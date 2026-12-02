"""Lab 06. Real NumPy neural training and deterministic design verification."""
import copy
import hashlib
import json
import math
import re
import numpy as np

SCHEMA_VERSION = 1
FEATURE_NAMES = [
    "token_jaccard", "class_coverage", "responsibility_coverage",
    "binary_token_cosine", "character_trigram_jaccard", "length_similarity",
    "shared_tokens_log", "exact_phrase",
]
STOP = {"a", "an", "the", "and", "or", "to", "of", "for", "with", "in", "on", "by"}

def tokens(text):
    return set(re.findall(r"[a-z]+", text.lower())) - STOP

def features(class_text, responsibility_text):
    left, right = tokens(class_text), tokens(responsibility_text)
    common = len(left & right)
    a = set(class_text.lower()[i:i+3] for i in range(max(0, len(class_text)-2)))
    b = set(responsibility_text.lower()[i:i+3] for i in range(max(0, len(responsibility_text)-2)))
    return [
        common / max(1, len(left | right)), common / max(1, len(left)),
        common / max(1, len(right)), common / math.sqrt(max(1, len(left)*len(right))),
        len(a & b) / max(1, len(a | b)),
        min(len(left), len(right)) / max(1, len(left), len(right)),
        math.log1p(common), float(responsibility_text.lower() in class_text.lower()),
    ]

# Entire application families are assigned to one split. No family is reused.
SPLITS = {
    "train": ["library", "clinic", "retail", "hotel", "transport"],
    "validation": ["equipment"],
    "test": ["warehouse", "events"],
}
PHRASES = [
    (
        ["validate incoming {d} requests and store records with audit history",
         "store {d} records and retrieve request history for validation"],
        ["validate incoming {d} requests", "store and retrieve {d} request records"],
    ),
    (
        ["assign staff to {d} jobs and schedule work with progress updates",
         "schedule {d} jobs and assign staff while tracking work progress"],
        ["assign staff and schedule {d} work", "update progress of {d} jobs"],
    ),
    (
        ["send {d} status messages and record delivery receipts",
         "record {d} message delivery history and send status updates"],
        ["send {d} status messages", "record {d} message delivery receipts"],
    ),
]

def make_examples(families):
    rows = []
    for family in families:
        # These variants introduce wording overlap across module boundaries.
        for variant in range(6):
            classes, responsibilities = [], []
            for role, (class_phrases, responsibility_phrases) in enumerate(PHRASES):
                for k, text in enumerate(class_phrases):
                    suffix = ["", " with status updates", " and record history"][variant % 3]
                    classes.append((role, text.format(d=family) + suffix))
                for text in responsibility_phrases:
                    suffix = ["", " for incoming requests"][variant // 3]
                    responsibilities.append((role, text.format(d=family) + suffix))
            for ci, (class_role, class_text) in enumerate(classes):
                for ri, (responsibility_role, responsibility_text) in enumerate(responsibilities):
                    rows.append(dict(
                        family=family, variant=variant, class_index=ci,
                        responsibility_index=ri,
                        x=features(class_text, responsibility_text),
                        y=int(class_role == responsibility_role),
                    ))
    return rows

CLASSES = [
    dict(id="incident", name="IncidentService", module="Reporting",
         description="validate incoming campus fault requests and store incident records"),
    dict(id="archive", name="IncidentArchive", module="Reporting",
         description="store campus incident records and retrieve request history"),
    dict(id="work", name="WorkOrderService", module="Maintenance",
         description="assign staff to maintenance jobs and update work progress"),
    dict(id="scheduler", name="TechnicianScheduler", module="Maintenance",
         description="schedule campus maintenance jobs and assign staff"),
    dict(id="notify", name="NotificationService", module="Notifications",
         description="send campus job status messages and record delivery receipts"),
    dict(id="delivery", name="DeliveryLog", module="Notifications",
         description="record campus message delivery receipts and retrieve message history"),
]
RESPONSIBILITIES = [
    dict(id="validate", name="Validate fault report", module="Reporting",
         owner="incident", description="validate incoming campus fault requests"),
    dict(id="store", name="Store incident report", module="Reporting",
         owner="archive", description="store and retrieve campus incident records"),
    dict(id="assign", name="Assign technician", module="Maintenance",
         owner="scheduler", description="assign staff and schedule campus maintenance work"),
    dict(id="progress", name="Update work order", module="Maintenance",
         owner="work", description="update progress of campus maintenance jobs"),
    dict(id="send", name="Send status message", module="Notifications",
         owner="notify", description="send campus job status messages"),
    dict(id="receipt", name="Record delivery receipt", module="Notifications",
         owner="delivery", description="record campus message delivery receipts"),
]
MODULES = ["Reporting", "Maintenance", "Notifications"]
CLASS_BY_ID = {item["id"]: item for item in CLASSES}
RESP_BY_ID = {item["id"]: item for item in RESPONSIBILITIES}
NODE_IDS = [item["id"] for item in CLASSES + RESPONSIBILITIES]

def sigmoid(z):
    return 1 / (1 + np.exp(-np.clip(z, -40, 40)))

def forward(x, model):
    hidden = np.tanh(x @ model["w1"] + model["b1"])
    return hidden, sigmoid(hidden @ model["w2"] + model["b2"])

def measurements(rows, probabilities):
    y = np.asarray([row["y"] for row in rows])
    predicted = probabilities >= 0.5
    tp = int(np.sum(predicted & (y == 1)))
    fp = int(np.sum(predicted & (y == 0)))
    fn = int(np.sum(~predicted & (y == 1)))
    precision, recall = tp / max(1, tp+fp), tp / max(1, tp+fn)
    # Rank each complete candidate set, using labels only to assess the winner.
    groups = {}
    for row, probability in zip(rows, probabilities):
        key = (row["family"], row["variant"], row["responsibility_index"])
        groups.setdefault(key, []).append((float(probability), row["y"]))
    top1 = sum(max(group, key=lambda pair: pair[0])[1] for group in groups.values())
    return dict(
        pairs=len(rows), accuracy=float(np.mean(predicted == y)), tp=tp, fp=fp, fn=fn,
        precision=precision, recall=recall,
        f1=2*precision*recall / max(1e-12, precision+recall),
        top1=top1 / len(groups),
    )

def train(seed=17, epochs=250, learning_rate=0.08):
    rng = np.random.default_rng(seed)
    rows = make_examples(SPLITS["train"])
    x = np.asarray([row["x"] for row in rows], dtype=float)
    y = np.asarray([row["y"] for row in rows], dtype=float)
    mean, scale = x.mean(axis=0), x.std(axis=0)
    scale[scale < 1e-8] = 1
    x = (x - mean) / scale
    model = dict(w1=rng.normal(0, 0.2, (len(FEATURE_NAMES), 12)),
                 b1=np.zeros(12), w2=rng.normal(0, 0.2, 12), b2=np.array(0.0))
    initial = {key: value.copy() for key, value in model.items()}
    history = []
    validation = make_examples(SPLITS["validation"])
    vx = (np.asarray([row["x"] for row in validation]) - mean) / scale
    vy = np.asarray([row["y"] for row in validation])
    loss = lambda p, target: float(-np.mean(
        target*np.log(np.clip(p, 1e-8, 1))+(1-target)*np.log(np.clip(1-p, 1e-8, 1))))
    for epoch in range(epochs+1):
        hidden, p = forward(x, model)
        if epoch % max(1, epochs//25) == 0 or epoch == epochs:
            _, vp = forward(vx, model)
            history.append(dict(epoch=epoch, train=loss(p,y), validation=loss(vp,vy)))
            print("Epoch %d · training loss %.5f · validation loss %.5f" % (epoch, history[-1]["train"], history[-1]["validation"]))
        if epoch == epochs:
            break
        delta = (p-y)/len(y)
        hidden_delta = delta[:,None]*model["w2"][None,:]*(1-hidden*hidden)
        # All gradients use the weights from the same forward pass.
        gw1, gb1 = x.T@hidden_delta, hidden_delta.sum(axis=0)
        gw2, gb2 = hidden.T@delta, delta.sum()
        model["w1"] -= learning_rate*gw1
        model["b1"] -= learning_rate*gb1
        model["w2"] -= learning_rate*gw2
        model["b2"] -= learning_rate*gb2
    test = make_examples(SPLITS["test"])
    tx = (np.asarray([row["x"] for row in test]) - mean) / scale
    _, probabilities = forward(tx, model)
    baseline = np.asarray([row["x"][0] for row in test])
    baseline_binary = (baseline >= 0.15).astype(float)
    baseline_metrics = measurements(test, baseline_binary)
    # Preserve continuous overlap scores for baseline ranking, fixed threshold for classification.
    ranking = measurements(test, baseline)
    baseline_metrics["top1"] = ranking["top1"]
    state = {key: value.tolist() for key,value in model.items()}
    state.update(mean=mean.tolist(), scale=scale.tolist())
    weights_changed = float(sum(np.linalg.norm(model[key]-initial[key]) for key in model))
    return dict(
        model=state, history=history, test=measurements(test, probabilities),
        baseline=baseline_metrics, split_families=SPLITS,
        train_pairs=len(rows), validation_pairs=len(validation),
        settings=dict(seed=seed, epochs=epochs, learning_rate=learning_rate),
        weights_changed=weights_changed,
        dataset_sha256=hashlib.sha256(json.dumps(dict(train=rows, validation=validation, test=test), sort_keys=True).encode()).hexdigest(),
    )

def score_pairs(training):
    state = {key: np.asarray(value) for key,value in training["model"].items()}
    pairs = [(c,r) for c in CLASSES for r in RESPONSIBILITIES]
    x = np.asarray([features(c["description"],r["description"]) for c,r in pairs])
    _, probabilities = forward((x-state["mean"])/state["scale"], state)
    return [dict(class_id=c["id"], responsibility_id=r["id"], probability=float(p),
                 overlap=features(c["description"],r["description"])[0])
            for (c,r),p in zip(pairs, probabilities)]

def adjacency(edges):
    matrix = np.zeros((len(NODE_IDS),len(NODE_IDS)), dtype=float)
    positions = {node:i for i,node in enumerate(NODE_IDS)}
    for c,r in edges:
        if c not in CLASS_BY_ID or r not in RESP_BY_ID:
            raise ValueError("Every edge must join a known class to a known responsibility.")
        i,j = positions[c], positions[r]
        matrix[i,j] = matrix[j,i] = 1
    return matrix

def inspect_graph(edges):
    unique = sorted(set(tuple(edge) for edge in edges))
    a = adjacency(unique)
    laplacian = np.diag(a.sum(axis=1))-a
    eigenvalues = np.linalg.eigvalsh(laplacian)
    remaining, components = set(NODE_IDS), []
    while remaining:
        queue, group = [min(remaining)], []
        while queue:
            node = queue.pop()
            if node not in remaining:
                continue
            remaining.remove(node)
            group.append(node)
            neighbors = [NODE_IDS[j] for j in np.flatnonzero(a[NODE_IDS.index(node)])]
            queue.extend(neighbors)
        components.append(sorted(group))
    violations = []
    for r in RESPONSIBILITIES:
        if not any(edge[1] == r["id"] for edge in unique):
            violations.append("Uncovered responsibility: "+r["name"])
        if (r["owner"],r["id"]) not in unique:
            violations.append("Required owner missing: "+CLASS_BY_ID[r["owner"]]["name"]+" / "+r["name"])
    for c in CLASSES:
        if not any(edge[0] == c["id"] for edge in unique):
            violations.append("Unused class: "+c["name"])
    for c,r in unique:
        if CLASS_BY_ID[c]["module"] != RESP_BY_ID[r]["module"]:
            violations.append("Boundary violation: "+CLASS_BY_ID[c]["name"]+" / "+RESP_BY_ID[r]["name"])
    if len(components) != 3:
        violations.append("Expected 3 responsibility modules; found "+str(len(components)))
    return dict(
        edges=unique, adjacency=a.tolist(), laplacian=laplacian.tolist(),
        eigenvalues=[float(value) for value in eigenvalues],
        zero_eigenvalues=int(np.sum(np.abs(eigenvalues)<1e-8)),
        components=components, violations=violations, passed=not violations,
        boundary_violations=sum(CLASS_BY_ID[c]["module"] != RESP_BY_ID[r]["module"] for c,r in unique),
        missing_owners=sum((r["owner"],r["id"]) not in unique for r in RESPONSIBILITIES),
        unused_classes=sum(not any(edge[0] == c["id"] for edge in unique) for c in CLASSES),
        coverage=sum(any(edge[1]==r["id"] for edge in unique) for r in RESPONSIBILITIES),
    )

def complete_design():
    return [(c["id"],r["id"]) for c in CLASSES for r in RESPONSIBILITIES
            if c["module"]==r["module"]]

def presets(training):
    scores = score_pairs(training)
    proposal = []
    for r in RESPONSIBILITIES:
        winner = max((p for p in scores if p["responsibility_id"]==r["id"]),
                     key=lambda p:p["probability"])
        proposal.append((winner["class_id"],r["id"]))
    full = complete_design()
    initial = [edge for edge in full if edge!=("delivery","receipt")]
    initial.append(("incident","assign"))
    trap = [edge for edge in full if edge!=("scheduler","assign")]
    return dict(initial=initial, model=proposal, trap=trap, contract=full)

def run_student(source, edges):
    namespace = {"np":np}
    checks = []
    result = dict(checks=checks, error=None, student_result=None,
                  expected_result=None, student_graph=None, design_result=None,
                  selected_edge_count=len(set(map(tuple, edges))))
    try:
        target = inspect_graph(edges)
        result["expected_result"] = dict(
            coverage=target["coverage"],
            boundary_violations=target["boundary_violations"],
            missing_owners=target["missing_owners"],
            components=target["zero_eigenvalues"],
        )
        exec(compile(source, "student_design.py", "exec"), namespace)
        student_a = np.asarray(namespace["build_design_graph"](NODE_IDS,copy.deepcopy(edges)), dtype=float)
        checks.append(dict(name="Adjacency includes all nodes and undirected bipartite edges",
                           passed=bool(np.array_equal(student_a,target["adjacency"]))))
        student_l = np.asarray(namespace["build_laplacian"](student_a), dtype=float)
        checks.append(dict(name="Laplacian equals D - A",passed=bool(
            student_l.shape == (len(NODE_IDS), len(NODE_IDS))
            and np.allclose(student_l,target["laplacian"]))))
        if (student_a.shape == student_l.shape == (len(NODE_IDS), len(NODE_IDS))
                and np.isfinite(student_a).all() and np.isfinite(student_l).all()):
            result["student_graph"] = dict(
                adjacency=student_a.tolist(), laplacian=student_l.tolist(),
                eigenvalues=np.linalg.eigvalsh(student_l).tolist(),
            )
        answer = namespace["verify_design"](copy.deepcopy(CLASSES),copy.deepcopy(RESPONSIBILITIES),copy.deepcopy(edges))
        required = {"coverage","boundary_violations","missing_owners","components"}
        if not isinstance(answer,dict) or not required.issubset(answer):
            raise ValueError("verify_design must return coverage, boundary_violations, missing_owners and components.")
        # Preserve the actual student output and normalize NumPy scalars for JSON.
        counts = {}
        for key in ["coverage", "boundary_violations", "missing_owners", "components"]:
            value = answer[key]
            if (isinstance(value, (bool, np.bool_)) or not np.isscalar(value)
                    or not np.isfinite(value) or float(value) != int(value)):
                raise ValueError(key + " must be a finite integer count.")
            counts[key] = int(value)
        result["student_result"] = counts
        checks.extend([
            dict(name="Responsibility coverage",passed=counts["coverage"]==target["coverage"]),
            dict(name="Boundary violation count",passed=counts["boundary_violations"]==target["boundary_violations"]),
            dict(name="Required owner count",passed=counts["missing_owners"]==target["missing_owners"]),
            dict(name="Connected components from Laplacian",passed=counts["components"]==target["zero_eigenvalues"]),
        ])
        # A design verdict is trustworthy only after all student calculations agree.
        if all(check["passed"] for check in checks):
            result["design_result"] = dict(passed=target["passed"], violations=target["violations"])
    except Exception as error:
        result["error"] = type(error).__name__+": "+str(error)
    return result

def dispatch(request):
    action = request["action"]
    if action == "train":
        result = train(int(request["seed"]),int(request["epochs"]),float(request["learning_rate"]))
        result.update(scores=score_pairs(result),presets=presets(result),classes=CLASSES,
                      responsibilities=RESPONSIBILITIES,node_ids=NODE_IDS)
        return result
    if action == "inspect":
        return inspect_graph(request["edges"])
    if action == "verify":
        result = run_student(request["source"],request["edges"])
        # Check on contrasting designs too, so hard-coded counts do not pass.
        suite = []
        training = request["training"]
        cases = presets(training)
        cases["empty_graph"] = []
        cases["duplicate_edges"] = cases["initial"] + cases["initial"]
        for name,edges in cases.items():
            suite.append(dict(design=name,**run_student(request["source"],edges)))
        result["suite"] = suite
        return result
    raise ValueError("Unknown lab action.")

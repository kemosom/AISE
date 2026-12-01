"""Reference implementation used by regression checks, not prefilled for students."""
import numpy as np

def build_design_graph(node_ids, edges):
    positions = {node: i for i, node in enumerate(node_ids)}
    a = np.zeros((len(node_ids), len(node_ids)))
    for left, right in edges:
        i, j = positions[left], positions[right]
        a[i, j] = a[j, i] = 1
    return a

def build_laplacian(adjacency):
    return np.diag(adjacency.sum(axis=1)) - adjacency

def verify_design(classes, responsibilities, edges):
    edges = set(map(tuple, edges))
    class_modules = {item['id']: item['module'] for item in classes}
    responsibility_modules = {item['id']: item['module'] for item in responsibilities}
    node_ids = [item['id'] for item in classes + responsibilities]
    eigenvalues = np.linalg.eigvalsh(build_laplacian(build_design_graph(node_ids, edges)))
    return {
        'coverage': len({r for c, r in edges}),
        'boundary_violations': sum(class_modules[c] != responsibility_modules[r] for c, r in edges),
        'missing_owners': sum((r['owner'], r['id']) not in edges for r in responsibilities),
        # NumPy scalar deliberately exercises JSON interoperability.
        'components': np.sum(np.abs(eigenvalues) < 1e-8),
    }

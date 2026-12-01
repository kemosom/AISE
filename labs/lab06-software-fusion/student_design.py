import numpy as np

def build_design_graph(node_ids, edges):
    """Return a symmetric 0/1 adjacency matrix containing every supplied node."""
    # TODO: Map IDs to positions. Add both directions for each edge.
    raise NotImplementedError("Complete build_design_graph().")

def build_laplacian(adjacency):
    """Return D - A. D contains each node's degree on its diagonal."""
    # TODO: Sum each adjacency row and construct the diagonal degree matrix.
    raise NotImplementedError("Complete build_laplacian().")

def verify_design(classes, responsibilities, edges):
    """
    Return a dictionary with:
      coverage: number of distinct covered responsibilities
      boundary_violations: number of edges joining different module labels
      missing_owners: number of required (owner, responsibility) pairs absent
      components: number of Laplacian eigenvalues with abs(value) < 1e-8

    Keep all class and responsibility nodes, including isolated nodes.
    Deduplicate edges so counts describe a simple graph.
    Class records have id and module. Responsibility records also have owner.
    Use your build_design_graph() and build_laplacian() functions.
    """
    # TODO: Check the engineering rules and calculate the component count.
    raise NotImplementedError("Complete verify_design().")

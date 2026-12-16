import unittest
from review_policy import choose_classes


class ReviewTests(unittest.TestCase):
    def test_empty_input(self):
        self.assertEqual(choose_classes([], 100), [])

    def test_exact_fit(self):
        rows = [{'name': 'A', 'loc': 100, 'p': 0.8}]
        self.assertEqual(choose_classes(rows, 100), ['A'])

    def test_skip_large_class(self):
        rows = [
            {'name': 'Large', 'loc': 1000, 'p': 1.0},
            {'name': 'Small', 'loc': 5, 'p': 0.001},
        ]
        self.assertEqual(choose_classes(rows, 10), ['Small'])


if __name__ == '__main__':
    unittest.main()

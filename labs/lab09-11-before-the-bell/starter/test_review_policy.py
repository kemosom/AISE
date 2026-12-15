import unittest
from review_policy import choose_classes, review_priority


class ReviewTests(unittest.TestCase):
    def test_empty_input(self):
        self.assertEqual(choose_classes([], 100), [])

    # Add a test for a class that exactly fills the budget.
    # Add a test where the first class is too large but a later one fits.


if __name__ == '__main__':
    unittest.main()

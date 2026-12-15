"""Add a boundary test for one of the three order-control rules.
Run this file with the same order_guard.py you are checking.
"""
import unittest
from order_guard import can_send, remaining_quantity, deployment_ready


class MyBoundaryTests(unittest.TestCase):
    def test_order_within_limit(self):
        # Keep this example. Add your own test method below it.
        self.assertTrue(can_send(1000, 10, 20, 2000, False))

    # Add three test_ methods: mixed versions, pending shares,
    # and an order that exceeds the total exposure limit.


if __name__ == '__main__':
    unittest.main()

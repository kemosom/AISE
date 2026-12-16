import unittest
from order_guard import can_send, deployment_ready, remaining_quantity


class GuardTests(unittest.TestCase):
    def test_order_within_limit(self):
        self.assertTrue(can_send(1000, 10, 20, 2000, False))

    def test_mixed_server_versions(self):
        versions = ['R2'] * 7 + ['R1']
        self.assertFalse(deployment_ready(versions, 'R2'))

    def test_pending_shares_are_reserved(self):
        self.assertEqual(remaining_quantity(100, 40, 20), 40)

    def test_total_exposure_blocks_order(self):
        self.assertFalse(can_send(1801, 10, 20, 2000, False))


if __name__ == '__main__':
    unittest.main()

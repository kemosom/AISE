import unittest
from test_support import replay, make_event, STOP_A, PACKAGE_A


class DeliveryTests(unittest.TestCase):
    def test_first_package_keeps_stop_open(self):
        result = replay([
            make_event('arrive-1', 'ARRIVE', STOP_A, at=1),
            make_event('deliver-1', 'DELIVERED', STOP_A, PACKAGE_A, at=2),
        ])
        self.assertEqual(result['completed'], [PACKAGE_A])
        self.assertEqual(result['cursor'], 0)

    def test_unknown_package_is_rejected(self):
        result = replay([
            make_event('arrive-2', 'ARRIVE', STOP_A, at=1),
            make_event('unknown-2', 'DELIVERED', STOP_A, 'unknown-package', at=2),
        ])
        self.assertEqual(result['completed'], [])
        self.assertEqual(result['last_outcome'], 'rejected')

    def test_retry_with_new_message_id(self):
        result = replay([
            make_event('arrive-3', 'ARRIVE', STOP_A, at=1),
            make_event('deliver-3', 'DELIVERED', STOP_A, PACKAGE_A, at=2),
            make_event('retry-3', 'DELIVERED', STOP_A, PACKAGE_A, at=3),
        ])
        self.assertEqual(result['completed'], [PACKAGE_A])
        self.assertEqual(result['cursor'], 0)
        self.assertEqual(result['last_outcome'], 'duplicate')
        self.assertEqual(result['clock'], 2)

    def test_failed_attempt_stays_pending(self):
        result = replay([
            make_event('arrive-4', 'ARRIVE', STOP_A, at=1),
            make_event('attempt-4', 'DELIVERY_ATTEMPTED', STOP_A, PACKAGE_A, at=2),
        ])
        self.assertEqual(result['completed'], [])
        self.assertEqual(result['attempts'][PACKAGE_A], 1)
        self.assertEqual(result['cursor'], 0)
        self.assertTrue(result['arrived'])

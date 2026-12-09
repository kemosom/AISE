import unittest
from test_support import replay, make_event, STOP_A, STOP_B, PACKAGE_A, PACKAGE_B, PACKAGE_NEXT


class DeliveryTests(unittest.TestCase):
    def test_first_package_keeps_stop_open(self):
        result = replay([
            make_event('arrive-1', 'ARRIVE', STOP_A, at=1),
            make_event('deliver-1', 'DELIVERED', STOP_A, PACKAGE_A, at=2),
        ])
        self.assertIn(PACKAGE_A, result['completed'])
        self.assertEqual(result['cursor'], 0)

    def test_unknown_package_is_rejected(self):
        result = replay([
            make_event('arrive-2', 'ARRIVE', STOP_A, at=1),
            make_event('unknown-2', 'DELIVERED', STOP_A, 'unknown-package', at=2),
        ])
        self.assertEqual(result['completed'], [])
        self.assertEqual(result['last_outcome'], 'rejected')

    # Add two to four more tests. Construct event lists and write assertions.
    # Investigate failed attempts, retries with a NEW event ID, out-of-order
    # messages, a completed stop and delays. Call replay() once per test with
    # at most ten events. Both suites use the same number of scenario runs.

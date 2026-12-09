import unittest
from test_support import replay,make_event,STOP_A,STOP_B,PACKAGE_A,PACKAGE_B,PACKAGE_NEXT

class DeliveryTests(unittest.TestCase):
    def test_partial_stop(self):
        state=replay([make_event('a','ARRIVE',STOP_A,at=1),make_event('p','DELIVERED',STOP_A,PACKAGE_A,at=2)])
        self.assertEqual(state['completed'],[PACKAGE_A]);self.assertEqual(state['cursor'],0)

    def test_same_message_retry(self):
        event=make_event('p','DELIVERED',STOP_A,PACKAGE_A,at=2)
        state=replay([make_event('a','ARRIVE',STOP_A,at=1),event,event])
        self.assertEqual(state['completed'],[PACKAGE_A]);self.assertEqual(state['last_outcome'],'duplicate')

    def test_new_id_retry(self):
        state=replay([make_event('a','ARRIVE',STOP_A,at=1),make_event('p','DELIVERED',STOP_A,PACKAGE_A,at=2),make_event('retry','DELIVERED',STOP_A,PACKAGE_A,at=3)])
        self.assertEqual(state['completed'],[PACKAGE_A]);self.assertEqual(state['cursor'],0)
        self.assertEqual(state['last_outcome'],'duplicate')

    def test_failed_attempt_and_recovery(self):
        state=replay([make_event('a','ARRIVE',STOP_A,at=1),make_event('attempt','DELIVERY_ATTEMPTED',STOP_A,PACKAGE_A,at=2),make_event('p','DELIVERED',STOP_A,PACKAGE_A,at=3),make_event('q','DELIVERED',STOP_A,PACKAGE_B,at=4)])
        self.assertEqual(state['attempts'][PACKAGE_A],1);self.assertEqual(state['cursor'],1)
        self.assertEqual(set(state['completed']),{PACKAGE_A,PACKAGE_B})

    def test_wrong_stop_and_unknown(self):
        state=replay([make_event('a','ARRIVE',STOP_A,at=1),make_event('wrong','DELIVERED',STOP_B,PACKAGE_NEXT,at=2),make_event('unknown','DELIVERED',STOP_A,'not-in-manifest',at=3)])
        self.assertEqual(state['completed'],[]);self.assertEqual(state['last_outcome'],'rejected')

    def test_delay_and_stale_update(self):
        state=replay([make_event('a','ARRIVE',STOP_A,at=1),make_event('delay','DELAY',STOP_A,at=2,delay_seconds=120),make_event('stale','DELIVERED',STOP_A,PACKAGE_A,at=3)])
        self.assertEqual(state['clock'],122);self.assertEqual(state['completed'],[])
        self.assertEqual(state['last_outcome'],'rejected')

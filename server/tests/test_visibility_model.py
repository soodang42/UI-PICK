import copy
import unittest
from server.visibility_model import obscured,_model


def block(x,y,w,h,*,size=0,photo=False,button=False,target=False,fill='none'):
    p=dict(x=x,y=y,w=w,h=h,size=size,fill=fill,icon='',paths=['mark'] if button else [])
    if photo:
        p['photo']='fixture'
    return dict(plane=p,items=['target'] if target or button else [])


class VisibilityTests(unittest.TestCase):
    def test_order_and_visibility(self):
        photo=block(0,30,312,210,photo=True)
        cover=block(10,32,287,208,fill='#ffffff')
        rows=[photo,cover]
        saved=copy.deepcopy(rows)
        self.assertTrue(obscured(rows))
        self.assertEqual(rows,saved)
        self.assertFalse(obscured([cover,photo]))
        self.assertFalse(obscured([photo,block(0,199,312,60,fill='#ffffff')]))
        self.assertFalse(obscured([photo,block(2,40,310,190)]))

    def test_text_and_button(self):
        text=block(61,170,180,28,size=17)
        button=block(80,163,204,44,button=True,fill='#335566')
        self.assertTrue(obscured([text,button]))
        self.assertFalse(obscured([button,text]))
        self.assertFalse(obscured([text,block(80,196,204,48,button=True,fill='#335566')]))
        self.assertFalse(obscured([text,block(80,163,204,44,button=True)]))

    def test_duplicate_only_on_same_route(self):
        action=block(20,28,240,54,target=True)
        drawing=block(22,29,241,53,button=True)
        self.assertTrue(obscured([action,drawing]))
        self.assertFalse(obscured([action,block(20,199,240,54,button=True)]))
        action['items']=['another']
        self.assertFalse(obscured([action,drawing]))
        self.assertFalse(obscured([]))

    def test_deployment_evidence(self):
        m=_model()
        self.assertEqual(m['raw'][-1][0],36)
        self.assertEqual(set(m['models']),{'text','duplicate','image'})
        for rule in m['models'].values():
            self.assertEqual(len(rule['weights']),6)
            self.assertGreaterEqual(rule['test_tp']/m['per_class'],.85)
            self.assertLessEqual(rule['test_fp']/m['per_class'],.05)

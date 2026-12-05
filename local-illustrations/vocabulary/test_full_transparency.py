import unittest
import numpy as np
from prepare_full_transparency import matte,cutout

class WhiteAndOpenStructures(unittest.TestCase):
    def test_white_surface_inside_solid_object_stays_opaque(self):
        rgb=np.full((512,512,3),255,dtype='float32');rgb[100:400,100:400]=[220,160,80]
        rgb[180:300,170:320]=[248,249,250]
        mask=np.zeros((512,512),'uint8');mask[100:400,100:400]=255;mask[180:300,170:320]=0
        alpha,restored,_=matte(rgb,mask,{'key':'test-white','name':'white cheese','topic_id':8})
        self.assertTrue(np.all(alpha[190:290,180:310]==1));self.assertGreater(restored,1000)
        image=np.array(cutout(rgb,alpha));self.assertTrue(np.array_equal(image[200,200,:3],rgb[200,200].astype('uint8')))
        self.assertEqual(int(image[0,0,3]),0)

    def test_white_hole_in_open_metal_structure_stays_transparent(self):
        rgb=np.full((512,512,3),255,dtype='float32');rgb[100:400,150:350]=[130,130,130];rgb[120:380,170:330]=255
        mask=np.zeros((512,512),'uint8');mask[100:400,150:350]=255
        alpha,_,open_structure=matte(rgb,mask,{'key':'test-clip','name':'paper clip','topic_id':5})
        self.assertTrue(open_structure);self.assertEqual(float(alpha[250,250]),0)
        self.assertGreater(float(alpha[200,155]),.9)

if __name__=='__main__':unittest.main()

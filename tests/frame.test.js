import {frameRatio} from "../src/FullPhoto";
test.each([[920,613,920/613],[400,750,0.75],[500,500,1],[800,245,800/245],[undefined,undefined,1],[0,100,1]])("encuadre %s por %s", (w,h,result)=>expect(frameRatio(w,h)).toBe(result));

shader_type canvas_item;
render_mode unshaded;
// The upper and lower parts of combat belong to the HUD and the hand.
// Grain is locked to the painting, so freezing the game freezes every dot.
varying vec2 paper;
void vertex(){
    paper=VERTEX;
}
float grain(vec2 x) {
    vec3 p=fract(vec3(x.xyx)*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
}
void fragment(){
    float edge=smoothstep(0.041,0.125,SCREEN_UV.y)*(1.0-smoothstep(.738,.842,SCREEN_UV.y));
    float brush=grain(floor(vec2(paper.x*.26+paper.y*.11,paper.y*.94)));
    float silk=grain(floor(paper*1.8));
    COLOR.rgb*=.968+.032*(brush+silk);
    COLOR.a*=edge;
}

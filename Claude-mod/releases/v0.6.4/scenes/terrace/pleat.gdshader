shader_type canvas_item;
varying vec2 ground;
void vertex(){
    // Cast shadow registered in the blouse, unaffected by window coordinates.
    ground=vec2(319.1614,251.6277)+VERTEX.x*vec2(.21319,-.019878)+VERTEX.y*vec2(.011794,.197076);
}
void fragment(){
    float h=ground.y;
    float w=ground.x;
    float seam=458.-3.*smoothstep(410.,435.,h);
    float occlusion=smoothstep(seam-45.,seam,w)*(1.-smoothstep(462.,469.,w));
    occlusion*=smoothstep(362.,385.,h)*(1.-smoothstep(420.,437.,h));
    COLOR.rgb*=mix(vec3(1.),vec3(.735,.678,.756),occlusion);
}

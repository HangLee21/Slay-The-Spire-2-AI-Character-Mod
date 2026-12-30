shader_type canvas_item;
render_mode unshaded;

// Close twelve soft petals on the watch. Preserve the game's threshold API.
// Overscan and the aspect-dependent anchor match the entry illustration.
uniform float threshold : hint_range(0.0, 1.0) = 0.0;
void fragment() {
    float aspect = SCREEN_PIXEL_SIZE.y / SCREEN_PIXEL_SIZE.x;
    float span = aspect * (941. / 1672.);
    float pivot = span > 1. ? 1. : .60;
    vec2 center = vec2(pivot+(1078./1672.-pivot)/span,410./941.);
    vec2 axis = vec2(aspect,1.);
    vec2 far_corner = max(center,vec2(1.)-center)*axis;
    vec2 delta = (UV-center)*axis;
    float a = atan(delta.y,delta.x+.000001);
    float leaf = .037*cos(12.*a-3.8*threshold);
    float radius = length(delta)*(1.+leaf);
    float t = clamp(threshold,0.,1.);
    float edge = mix(1.045*length(far_corner)+.05,-.052,t);
    float line = radius-edge;
    float alpha = smoothstep(-.038,.038,line);
    float rim = 1.-smoothstep(.0,.041,abs(line));
    vec3 plum = vec3(.13,.097,.197)*(1.-t);
    vec3 dusk = mix(vec3(.41,.283,.57),vec3(.948,.619,.466),.65+6.*leaf);
    COLOR=vec4(plum+dusk*rim,alpha);
}

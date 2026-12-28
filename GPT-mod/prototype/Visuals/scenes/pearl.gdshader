shader_type canvas_item;
render_mode unshaded;
// Silk beneath a neutral key. Keep the warmth of the face and the two
// irises in the atlas. Convert the broad violet fill into a cool pearl
// half-tone while keeping the graphite outline intact.
uniform bool crown = false;
uniform bool garment = false;
uniform float strength : hint_range(0.,1.) = 1.;
varying vec4 stage;
void vertex() {
    stage = COLOR;
}
void fragment() {
    vec4 texel = texture(TEXTURE,UV);
    vec3 c = texel.rgb;
    float l = dot(c,vec3(.265,.62,.115));
    float value = mix(l,1.0-pow(max(.0,1.-l),1.5),smoothstep(.085,.69,l)*.79);
    float tint = sin(l*3.14159265);
    vec3 pearl = vec3(value)+vec3(-.008,-.005,.038)*tint;
    // Saturated accents, ink lines and skin need a little more contrast.
    float w = smoothstep(-.087,.017,c.b-c.g);
    w = max(w,.82*smoothstep(.06,.21,c.b-c.g));
    if (garment) {
        w = max(w,.79);
    } else {
        w *= 1.-smoothstep(.05,.117,c.r-c.b);
    }
    if (crown) {
        vec2 p = UV / TEXTURE_PIXEL_SIZE;
        vec2 a = (p-vec2(371.,363.))/vec2(42.,38.);
        vec2 b = (p-vec2(463.,376.))/vec2(30.,33.);
        w *= smoothstep(.76,1.04,min(length(a),length(b)));
    }
    w *= strength*(.68+.32*smoothstep(.12,.49,l));
    vec3 final_color = mix(c,pearl,w);
    COLOR = vec4(final_color,texel.a)*stage;
}

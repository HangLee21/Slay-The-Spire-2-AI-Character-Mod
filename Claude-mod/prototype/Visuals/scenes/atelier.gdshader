shader_type canvas_item;
render_mode unshaded;

// A single moving gaze under two fixed eyelids. Disable when the painted
// cel closes or averts its eyes. All distances refer to the original plate.
uniform vec2 gaze = vec2(0.);
varying vec4 ambient_tint;
float iris(vec2 eye) {
    vec2 e = vec2(dot(eye, vec2(.914, -.405)), dot(eye, vec2(.405, .914)));
    return 1. - smoothstep(.60, 1., length(e / vec2(16., 7.5)));
}
void vertex() {
    ambient_tint = COLOR;
}
void fragment() {
    // The native select screen overscans this Control. Keep the face steady
    // in screen space and extend only the dark left background on ultrawide.
    float relative = SCREEN_PIXEL_SIZE.y / SCREEN_PIXEL_SIZE.x
                     * TEXTURE_PIXEL_SIZE.x / TEXTURE_PIXEL_SIZE.y;
    vec2 uv = SCREEN_UV;
    float anchor = relative > 1. ? 1. : .68;
    uv.x = anchor + (uv.x - anchor) * relative;
    float beyond = max(-uv.x, 0.);
    if (beyond > 0.) uv.x = .26 * (1. - exp(-beyond / .26));
    vec2 px = uv * vec2(1671., 941.);
    float cover = max(iris(px - vec2(1176., 192.)), iris(px - vec2(1244., 160.)));
    uv -= gaze * cover / vec2(1671., 941.);
    vec4 plate = texture(TEXTURE, clamp(uv, vec2(.0001), vec2(.9999)));
    float shade = 1. - smoothstep(.06, .55, SCREEN_UV.x);
    plate.rgb *= 1. - .33 * shade - .44 * smoothstep(.0, .27, beyond);
    COLOR = plate * ambient_tint;
}

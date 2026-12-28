shader_type canvas_item;
render_mode unshaded;

uniform float threshold : hint_range(0.0, 1.0) = 0.0;

void fragment() {
    // The twelve petals of the watch shutter close around the orange blossom.
    vec2 pos = (UV - vec2(0.64, 0.45)) * vec2(1.55, 1.);
    float angle = atan(pos.y, pos.x + 0.00001);
    float dial = length(pos) * (1. + 0.055 * sin(12. * angle + threshold * 4.));
    float edge = (1. - threshold) * 1.36 - 0.05;
    float alpha = smoothstep(edge - .035, edge + .035, dial);
    float brass = 1. - smoothstep(0., 0.028, abs(dial - edge));
    COLOR = vec4(vec3(.16, .059, .044) * (1. - threshold)
            + vec3(.97, .60, .25) * brass, alpha);
}

shader_type canvas_item;
render_mode unshaded;

uniform float threshold : hint_range(0.0, 1.0) = 0.0;

void fragment() {
    // The two edges of a folded paper boat meet as the screen goes dark.
    float seam = UV.x * 0.82 + abs(UV.y - 0.55) * 0.28;
    float edge = threshold * 1.14 - 0.07;
    float veil = 1.0 - smoothstep(edge - 0.04, edge + 0.04, seam);
    float rim = 1.0 - smoothstep(0.0, 0.045, abs(edge - seam));
    vec3 tint = vec3(0.11, 0.065, 0.18) * (1.0 - threshold)
              + vec3(0.45, 0.30, 0.62) * rim;
    COLOR = vec4(tint, veil);
}

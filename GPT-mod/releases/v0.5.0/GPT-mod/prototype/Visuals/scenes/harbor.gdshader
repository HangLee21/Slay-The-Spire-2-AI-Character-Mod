shader_type canvas_item;
render_mode unshaded;

// The character screen supplies an overscanned background container. Sample in
// viewport coordinates to keep the horn tips and the paper boat in frame.
varying vec4 dawn_tint;
uniform float sun_time = 0.0;
uniform vec2 parallax_px = vec2(0.0);

void vertex() {
    dawn_tint = COLOR;
}

void fragment() {
    float viewport_aspect = SCREEN_PIXEL_SIZE.y / SCREEN_PIXEL_SIZE.x;
    float relative_width = viewport_aspect * TEXTURE_PIXEL_SIZE.x / TEXTURE_PIXEL_SIZE.y;
    vec2 uv = SCREEN_UV;
    float anchor = relative_width > 1.0 ? 1.0 : 0.6;
    uv.x = anchor + (uv.x - anchor) * relative_width;

    // On wide screens extend only the shadowed cliff at the left edge.
    float extra = max(0.0, -uv.x);
    if (extra > 0.0) {
        uv.x = 0.28 * (1.0 - exp(-extra / 0.28));
    }
    uv = clamp(uv + parallax_px * TEXTURE_PIXEL_SIZE, vec2(.00025), vec2(.99975));
    vec2 ink = uv / TEXTURE_PIXEL_SIZE;
    // Harbor perspective. The dock and the large sailing vessel are still.
    float quay = 910.0 - 0.216*ink.x;
    float sea = smoothstep(494.0,523.0,ink.y) * (1.0-smoothstep(quay-54.0,quay-8.0,ink.y));
    float glint = 0.0;
    if (sea > 0.0) {
        float a = sin(ink.y*.234 - sun_time*1.8 + ink.x*.011);
        float b = sin(ink.y*.528 + sun_time*1.4 - ink.x*.032);
        uv.x += (3.6*a+1.35*b) * sea * TEXTURE_PIXEL_SIZE.x;
        uv.y += 0.48*b * sea * TEXTURE_PIXEL_SIZE.y;
        glint = pow(max(.0, a*.71+b*.29), 5.0)*sea;
    }
    vec4 paint = texture(TEXTURE, uv);
    // Keep the sunlit gaps gold. Cool the violet rock faces and the sea
    // underneath so the white silhouette separates from the far hillside.
    float violet = smoothstep(.0,.12,paint.b-paint.g) * (1.-smoothstep(.015,.155,paint.r-paint.b));
    float tone = dot(paint.rgb,vec3(.25,.64,.11));
    vec3 slate = tone * vec3(.837,1.045,1.215);
    paint.rgb = mix(paint.rgb,slate,.735*violet);
    paint.rgb += vec3(.23,.17,.11)*glint*smoothstep(.25,.67,paint.r);
    paint.rgb *= 1.0 - 0.57 * smoothstep(0.0, 0.33, extra);
    COLOR = paint * dawn_tint;
}

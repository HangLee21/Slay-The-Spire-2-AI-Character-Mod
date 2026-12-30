shader_type canvas_item;
render_mode unshaded;

// The game's Control overscans and slides. The painted floor and the rig share
// a height fit in viewport coordinates, including the fold beyond the left arch.
varying vec4 light;
uniform vec2 offset_px;
uniform float hour = 0.;
uniform float resonance = 0.;
uniform float invite = 0.;

void vertex() { light = COLOR; }

void fragment() {
    float ratio = (SCREEN_PIXEL_SIZE.y / SCREEN_PIXEL_SIZE.x) * (941. / 1672.);
    float pivot = ratio > 1. ? 1. : .60;
    vec2 uv = SCREEN_UV;
    uv.x = pivot + (uv.x - pivot) * ratio;
    float extra = max(-uv.x, 0.);
    if (extra > 0.) { uv.x = .205 * (1. - exp(-extra / .205)); }
    vec2 p = uv * vec2(1672.,941.);
    // Pivot the view above the shoes. Stone, contact and sole stay together.
    p += offset_px * (1. - smoothstep(649.,818.,p.y));
    // Restrict the breeze to the narrow open water behind the teacup.
    float water = smoothstep(463.,477.,p.y) * (1.-smoothstep(537.,557.,p.y));
    water *= smoothstep(739.,830.,p.x) * (1.-smoothstep(1250.,1370.,p.x));
    water *= 1.-smoothstep(509.,532.,p.y)*(1.-smoothstep(33.,56.,abs(p.x-915.)));
    float shine = 0.;
    if (water > .0) {
        float a = sin(.282*p.y + .013*p.x + hour*1.46);
        float b = sin(.461*p.y - .022*p.x - hour*1.87);
        p += vec2(2.41*a-.91*b,.45*b)*water;
        shine = pow(max(0.,a*.64+b*.36), 4.)*water;
    }
    vec4 paint = texture(TEXTURE, clamp(p*TEXTURE_PIXEL_SIZE,vec2(.0005),vec2(.9995)));
    float grey = dot(paint.rgb,vec3(.245,.64,.115));
    float lavender = smoothstep(.0,.122,paint.b-paint.g)*(1.-smoothstep(.01,.18,paint.r-paint.b));
    paint.rgb = mix(paint.rgb,grey*vec3(.834,1.025,1.226),lavender*.74);
    paint.rgb += vec3(.154,.123,.101)*shine*smoothstep(.24,.78,paint.r);
    float dusk = 1. - smoothstep(.19,.476,SCREEN_UV.x);
    paint.rgb *= 1. - .30*dusk - .45*smoothstep(.0,.31,extra);
    float bell = length((p - vec2(886.,252.))/vec2(.93,1.));
    float hot = exp(-.029*bell)*resonance*.67;
    hot += exp(-.028*length(p-vec2(914.,541.)))*invite*.51;
    paint.rgb += hot*vec3(1.,.62,.29);
    COLOR = paint * light;
}

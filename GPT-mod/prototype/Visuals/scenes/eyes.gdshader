shader_type canvas_item;
render_mode unshaded;

uniform vec2 lids = vec2(0.0);
uniform vec2 gaze = vec2(0.0);
varying vec4 tint;

// Hand-traced limits of the painted lashes and sclera, 2 px per sample.
// Local x increases from nose to temple. The two eyes are foreshortened
// differently. Their outer corners meet the hair at different heights.
const vec2 FAR[16] = {
    vec2(1.,4.), vec2(-1.,5.), vec2(-6.,7.), vec2(-8.,8.5),
    vec2(-10.,9.), vec2(-10.,10.), vec2(-11.,9.8), vec2(-11.,8.5),
    vec2(-11.,7.), vec2(-11.,6.), vec2(-10.8,5.), vec2(-7.4,3.6),
    vec2(-6.,2.2), vec2(-3.9,.5), vec2(-3.5,.1), vec2(-3.7,-.2)
};
const vec2 NEAR[19] = {
    vec2(-6.,3.), vec2(-6.7,5.5), vec2(-8.5,6.8), vec2(-9.,8.),
    vec2(-10.,9.), vec2(-10.,10.), vec2(-10.,10.), vec2(-10.6,10.),
    vec2(-10.,10.5), vec2(-10.,11.), vec2(-10.,11.), vec2(-9.,11.),
    vec2(-8.5,8.), vec2(-7.,6.), vec2(-6.,5.5), vec2(-3.,4.5),
    vec2(-1.5,2.7), vec2(-.8,1.3), vec2(.3,.4)
};

vec2 limits(float x, bool far_eye) {
    float u = clamp(x * .5 + (far_eye ? 6. : 8.), 0., far_eye ? 14.999 : 17.999);
    int k = int(u);
    if (far_eye) {
        return mix(FAR[k], FAR[k+1], fract(u));
    }
    return mix(NEAR[k], NEAR[k+1], fract(u));
}

void vertex() {
    tint = COLOR;
}

void fragment() {
    vec2 pixel = UV / TEXTURE_PIXEL_SIZE;
    bool far_eye = pixel.x < 1124.;
    vec2 q = pixel - (far_eye ? vec2(1101.,179.) : vec2(1153.,159.));
    float x = dot(q, vec2(.944,-.33)) * (far_eye ? -1. : 1.);
    float y = dot(q, vec2(.33,.944));
    vec2 border = limits(x, far_eye);
    float aa = max(1.04, .68 * fwidth(y));
    float inner = far_eye ? -10.7 : -15.6;
    float outer = far_eye ? 12.7 : 14.2;
    float u = clamp((x-inner)/(outer-inner), 0., 1.);
    float mask = smoothstep(inner-2.8,inner-.1,x) * (1.0-smoothstep(outer+1.6,outer+5.,x));
    float fold = border.x - (far_eye ? 1.35*(1.-smoothstep(-7.,-3.,x)) : 0.);
    mask *= smoothstep(fold-2.2, fold-.2, y) * (1.-smoothstep(border.y, border.y+4.2, y));
    // The far cheek meets both the hair and a thin sliver of rim light.
    if (far_eye) {
        mask *= 1.-smoothstep(11.2,13.2,x+.32*y);
        mask = max(mask, smoothstep(9.,13.,x)*(1.-smoothstep(14.,17.,x))*
            smoothstep(-5.4,-3.6,y)*(1.-smoothstep(-1.8,1.1,y)));
    }

    float close = far_eye ? lids.x : lids.y;
    float wink = smoothstep(.06,.84,abs(lids.x-lids.y));
    float arch = 4. * u * (1.-u);
    float open = far_eye ? -8.15+.071*(x-1.9)*(x-1.9) : -6.95+.019*(x+4.)*(x+4.);
    float ends = far_eye ? mix(2.,-.85,u) : mix(-2.8,1.25,u);
    float shut = ends + mix(4.25,-2.45,wink) * arch;
    float rim = mix(open, shut, close);
    float tip = max(x-outer,0.);
    rim -= tip * (.42-.46*wink+.045*tip);

    // Follow the pointer in screen space. Pin the corners and do not pull
    // either the eyelid or its cast shadow along with the glint.
    float aperture = smoothstep(1.1,5.7,y-open) * smoothstep(-.7,4.4,border.y-y);
    aperture *= smoothstep(inner,inner+5.8,x) * (1.-smoothstep(outer-7.,outer-.4,x));
    vec2 offset = gaze * vec2(1.99,1.04) * aperture * (far_eye ? .84 : 1.);
    vec3 iris = texture(TEXTURE, UV-offset*TEXTURE_PIXEL_SIZE).rgb;
    float move = mask * smoothstep(0.,.12,length(offset));

    // The lower lid rises slightly at the end, especially during a wink.
    float lower = mix(border.y+1.4,shut,close*close);
    float lid = max(1.-smoothstep(rim-.4,rim+.6,y),smoothstep(lower-1.,lower+.8,y));
    float body = mask * lid * smoothstep(0.,.2,close);
    vec3 skin = far_eye ? vec3(.967,.716,.662) : vec3(.939,.657,.65);
    skin -= vec3(.14,.127,.092)*smoothstep(.45,1.,u)*(1.-smoothstep(-6.,4.,y));
    skin += vec3(.018,.033,.024)*smoothstep(-8.,.8,y);
    skin -= vec3(.02,.095,.068)*smoothstep(.2,11.,y);
    skin -= vec3(.137,.147,.081)*exp(-.36*abs(y-rim));
    skin += vec3(.026,.017,.008)*exp(-.38*abs(y-rim+3.4))*arch;
    // A soft fold and a second, shorter flick break the clean vector arc.
    skin -= vec3(.098,.117,.073)*exp(-.62*abs(y-rim+6.3))*arch*close;
    float w = (.34 + 1.06 * smoothstep(0.,.6,u)) * (1.-smoothstep(outer-1.,outer+4.5,x));
    w += .52*(1.-close)*arch;
    float stroke = (1.-smoothstep(w-aa,w+aa,abs(y-rim))) * smoothstep(inner-.4,inner+2.6,x);
    float flick = (1.-smoothstep(.15,1.42,abs(y-rim+.55*(x-outer+3.))));
    flick *= smoothstep(outer-3.6,outer-2.,x)*(1.-smoothstep(outer,outer+2.,x));
    stroke = max(stroke*(1.-smoothstep(outer+.1,outer+4.1,x)),flick*.82)*smoothstep(.0,.24,close);
    vec3 ink = mix(vec3(.52,.265,.30),vec3(.335,.165,.248),smoothstep(.0,.53,u));
    float coverage = mix(mix(move,1.,body),1.,stroke);
    vec3 paint = mix(mix(iris*move,skin,body),ink,stroke);
    COLOR = tint * vec4(paint/max(coverage,.0001),coverage);
}

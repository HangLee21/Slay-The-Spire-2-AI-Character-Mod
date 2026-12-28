shader_type canvas_item;
render_mode unshaded;

uniform vec3 expression = vec3(0.0);
varying vec2 pixel;
varying vec4 tint;

// Upper and lower limits traced against the painted eye sockets. The narrow
// eye is cut off by a lock of hair and the far edge of the face.
const vec2 WIDE[24] = {
    vec2(343.,348.), vec2(344.,352.), vec2(344.,355.), vec2(344.,359.),
    vec2(344.,362.), vec2(335.,366.), vec2(337.,370.), vec2(338.,373.),
    vec2(339.,376.), vec2(339.,379.), vec2(338.,381.), vec2(337.,382.),
    vec2(335.,383.), vec2(337.,384.), vec2(337.,384.), vec2(337.,384.),
    vec2(338.,384.), vec2(339.,384.), vec2(340.,384.), vec2(340.,384.),
    vec2(345.,382.), vec2(348.,377.), vec2(353.,371.), vec2(362.,365.)
};
const vec2 SLIM[21] = {
    vec2(368.,387.), vec2(363.,389.), vec2(360.,389.), vec2(357.,390.),
    vec2(355.,391.), vec2(354.,392.), vec2(352.,393.), vec2(350.,393.),
    vec2(350.,393.), vec2(349.,393.), vec2(349.,393.), vec2(348.,393.),
    vec2(348.,390.), vec2(346.,384.), vec2(345.,378.), vec2(344.,375.),
    vec2(344.,372.), vec2(350.,368.), vec2(351.,364.), vec2(352.,362.),
    vec2(355.,359.)
};

vec2 contour(float x, bool wide) {
    float pos = wide ? clamp((x-316.)*.25,0.,22.999) : clamp((x-450.)*.5,0.,19.999);
    int k = int(pos);
    if (wide) {
        return mix(WIDE[k],WIDE[k+1],fract(pos));
    }
    return mix(SLIM[k],SLIM[k+1],fract(pos));
}

float band(float delta, float width, float aa) {
    return 1.-smoothstep(width-aa,width+aa,abs(delta));
}

vec4 eye(vec2 p, float aa, float shut, float voice, float strain) {
    bool wide = p.x < 430.;
    float x = p.x;
    float y = p.y;
    vec2 border = contour(x,wide);
    float mask = wide ? smoothstep(314.,320.,x)*(1.-smoothstep(406.,411.,x))
                      : smoothstep(447.,451.,x)*(1.-smoothstep(483.,490.,x));
    float fold = border.x - (wide ? smoothstep(367.,390.,x)*2.1 : .8);
    mask *= smoothstep(fold-3.5,fold-.65,y)*(1.-smoothstep(border.y,border.y+(wide ? 7. : 4.),y));

    // Measure from the inner corner. Keep the outer lash anchored as the
    // lid rolls down and the lower lash rises to meet it.
    float outward = wide ? 405.-x : x-451.;
    float span = wide ? 70. : 31.;
    float u = clamp(outward/span,0.,1.);
    float dome = 4.*u*(1.-u);
    float tip = max(0.,outward-span);
    float happy = voice * (1.-smoothstep(.15,.74,strain));
    float tense = smoothstep(.44,1.,strain);
    float delta = wide ? x-368. : x-473.;
    float start = wide ? 343.+(delta>0. ? .0134 : .007)*delta*delta
                       : 354.+.033*delta*delta;
    float bend = mix(wide ? 12.7 : 9.,wide ? -8.5 : -6.5,happy);
    bend = mix(bend,1.,tense);
    float end = wide ? mix(364.,356.,u) : mix(374.,366.,u);
    end += dome*bend + (1.-u)*tense*6. - u*tense*3.;
    float edge = mix(start,end,shut);
    edge -= tip*(.22+.019*tip);
    float cheek = wide ? 384.4-.0115*(x-382.)*(x-382.) : 393.4-.058*(x-463.)*(x-463.);
    float lower = mix(cheek,end,shut*shut);
    float cover = max(1.-smoothstep(edge-aa,edge+aa,y),smoothstep(lower-aa,lower+aa,y));
    float body = mask*cover;

    // Warm lid, reflected cheek light and a narrow fold. The small strokes
    // are feathered using the actual screen footprint of the rig.
    vec3 skin = wide ? vec3(.992,.855,.804) : vec3(.995,.852,.798);
    float blush = wide ? smoothstep(358.,388.,y)*(1.-smoothstep(369.,411.,x)) : smoothstep(373.,392.,y);
    skin -= vec3(.01,.108,.092)*blush;
    float shade = wide ? (1.-smoothstep(320.,351.,x))*(1.-smoothstep(342.,366.,y))
                       : smoothstep(464.,489.,x)*(1.-smoothstep(363.,395.,y));
    skin = mix(skin,wide ? vec3(.731,.425,.504) : vec3(.636,.343,.443),shade);
    skin -= vec3(.145,.207,.154)*exp(-.131*abs(y-edge));
    skin += vec3(.014,.046,.046)*exp(-.14*abs(y-edge+10.))*dome;
    skin -= vec3(.048,.139,.115)*band(y-edge+15.,1.2,aa+1.6)*dome*shut;
    skin -= vec3(.08,.232,.174)*band(y-lower,1.1,aa+1.)*dome*smoothstep(.15,.43,shut)*(1.-shut);
    float weight = mix(.72,4.53,smoothstep(.0,.61,u)) + (1.-shut)*1.7*dome;
    weight *= 1.-smoothstep(span-4.,span+(wide ? 21. : 18.),outward);
    float d = y-edge;
    float ink = band(d,weight,aa)*smoothstep(-2.,4.,outward);
    ink *= 1.-smoothstep(wide ? 16. : 12.,wide ? 22. : 18.,tip);
    float flick = outward-span+(wide ? 10. : 4.);
    float whisker = band(d+.62*flick,2.32,aa)*smoothstep(-3.,2.,flick);
    whisker *= 1.-smoothstep(wide ? 8. : 5.,wide ? 14. : 9.,flick);
    ink = max(ink,whisker);
    vec3 plum = mix(vec3(.46,.18,.263),vec3(.188,.063,.214),smoothstep(.02,.5,u));
    plum += vec3(.095,.068,.097)*band(d+1.7,1.3,aa+1.4)*dome;
    float a = mix(body,1.,ink);
    vec3 rgb = mix(skin*body,plum,ink)/max(a,.0001);
    return vec4(rgb,a*smoothstep(0.,.19,shut));
}

vec4 mouth(vec2 p, float aa, float shut, float voice, float strain) {
    // A closed smile opens into a small calling mouth. A flinch softens the
    // smile and draws its corners inward. The relaxed blink leaves it alone.
    float wince = smoothstep(.18,.6,strain)*shut;
    float effort = max(wince,smoothstep(.42,1.,strain)*.46);
    float radius = 21.4-6.*effort;
    float x = clamp((p.x-426.3)/radius,-1.,1.);
    float r = max(0.,1.-x*x);
    float line = 437.75 + 2.6*x - 6.7*x*x;
    line = mix(line,434.6+1.6*x+4.2*x*x,effort);
    float top = line-(5.8+2.1*effort)*voice*pow(r,.73);
    float base = line+voice*(11.4-1.4*effort)*pow(r,.87);
    float width = 1.22+(.52-.85*effort)*abs(x);
    float outside = max(top-p.y,p.y-base);
    float bounds = length(max(vec2(abs(p.x-426.3)-radius,outside),vec2(0.)))+min(0.,outside);
    float lip = 1.-smoothstep(width-aa,width+aa,bounds);
    vec3 color = mix(vec3(.991,.859,.805),vec3(.986,.775,.737),
        band(p.y-base-3.8,2.,aa+1.8)*r*.63);
    vec3 rose = mix(vec3(.603,.181,.252),vec3(.494,.114,.209),voice);
    rose += vec3(.23,.22,.175)*r*(1.-voice);
    float surface = base-7.72*r+1.7*x;
    float tongue = smoothstep(surface-aa,surface+aa+1.,p.y);
    vec3 tongue_tint = mix(vec3(.988,.464,.523),vec3(.861,.292,.339),smoothstep(base-2.,base+1.,p.y));
    rose = mix(rose,tongue_tint,voice*tongue*smoothstep(.02,.28,r));
    float light = band(p.y-top-1.35,1.46,aa+.22)*(1.-smoothstep(.32,.76,abs(x+.21)));
    rose = mix(rose,vec3(1.,.95,.85),light*voice*(1.-effort));
    color = mix(color,rose,lip);
    float alpha = 1.-smoothstep(.88,1.17,length((p-vec2(426.,436.))/vec2(30.,19.)));
    return vec4(color,alpha*smoothstep(0.,.17,max(voice,effort)));
}

void vertex() {
    pixel = VERTEX;
    tint = COLOR;
}

void fragment() {
    float aa = max(1.,length(vec2(dFdx(pixel.y),dFdy(pixel.y)))*.61);
    if (pixel.y > 409.) {
        COLOR = tint*mouth(pixel,aa,expression.x,expression.y,expression.z);
    } else {
        COLOR = tint*eye(pixel,aa,expression.x,expression.y,expression.z);
    }
}

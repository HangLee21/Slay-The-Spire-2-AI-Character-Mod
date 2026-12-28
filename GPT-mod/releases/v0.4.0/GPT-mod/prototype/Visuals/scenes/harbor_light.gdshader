shader_type canvas_item;
render_mode unshaded;

// A cooler fill on white silk, hair and scales. Direct light from the
// harbour keeps its honey-coloured edges. No shared battle materials.
uniform float silver : hint_range(0.,1.) = .84;
uniform int piece = 0; // 0 cloth, 1 head, 2 hand and arm, 3 wing, 4 neck
varying vec4 ink;

void vertex() {
    ink = COLOR;
}

float gate(vec2 q, vec2 size) {
    float d = length(q / size);
    return 1.-smoothstep(.82,1.10,d);
}

void fragment() {
    vec4 texel = texture(TEXTURE,UV);
    vec3 pigment = texel.rgb;
    vec2 p = UV / TEXTURE_PIXEL_SIZE;
    float l = dot(pigment,vec3(.255,.635,.11));
    float sky = smoothstep(.06,.62,l);
    float v = mix(l,1.-pow(max(.0,1.-l),1.49),sky*.78);
    float half_tone = sin(l*3.14159265);
    vec3 shell = vec3(v)+half_tone*vec3(-.012,.001,.031);
    float gold = smoothstep(-.024,.207,pigment.r-pigment.b);
    float blend = silver*(1.-.76*gold)*(.68+.32*smoothstep(.1,.48,l));
    // Preserve the identity colours. In particular a moving iris must use
    // the same violet as the resting one under the eyelid node.
    if (piece==1) {
        float eyes = max(gate(p-vec2(1100.,178.),vec2(22.,16.)),
                         gate(p-vec2(1154.,157.),vec2(26.,18.)));
        float face = max(gate(p-vec2(1133.,181.),vec2(61.,54.)),
                         gate(p-vec2(1212.,152.),vec2(24.,19.)));
        blend *= 1.-max(eyes,face*smoothstep(.002,.10,pigment.r-pigment.b));
        // Cross-fade the underside of the jaw into the neck underneath.
        // Follow the painted collar, without fading the silhouette or the pin.
        float under = max(231.9-.64*(p.x-1144.),218.1-.24*(p.x-1166.));
        float join = smoothstep(1143.,1151.,p.x)*(1.-smoothstep(1180.,1191.,p.x));
        texel.a *= 1.-join*smoothstep(under-5.3,under-.1,p.y);
    } else if(piece==2) {
        float palm = gate(p-vec2(990.,308.),vec2(37.,20.));
        float upper = gate(p-vec2(1168.,275.),vec2(39.,48.));
        blend *= 1.-max(palm,upper)*smoothstep(.002,.115,pigment.r-pigment.b);
    } else if(piece==4) {
        float neck = gate(p-vec2(1163.,216.),vec2(29.,27.));
        blend *= 1.-neck*smoothstep(.002,.10,pigment.r-pigment.b);
    } else if(piece==3) {
        shell += half_tone*vec3(.009,.001,.026);
    }
    COLOR=vec4(mix(pigment,clamp(shell,0.,1.),blend),texel.a)*ink;
}


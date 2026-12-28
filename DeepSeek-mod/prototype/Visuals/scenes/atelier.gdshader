shader_type canvas_item;
render_mode unshaded;
void fragment(){
 float ratio=SCREEN_PIXEL_SIZE.y/SCREEN_PIXEL_SIZE.x*TEXTURE_PIXEL_SIZE.x/TEXTURE_PIXEL_SIZE.y;
 vec2 uv=vec2(.7,.48)+(SCREEN_UV-vec2(.7,.48))*vec2(min(ratio,1.),min(1.,1./ratio));
 vec4 t=texture(TEXTURE,uv);
 COLOR=vec4(t.rgb*mix(vec3(.28,.38,.51),vec3(1.),smoothstep(.08,.6,SCREEN_UV.x)),1.)*COLOR.a;
}

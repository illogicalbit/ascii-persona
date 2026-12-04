uniform sampler2D tDiffuse;
uniform sampler2D tFontAtlas;
uniform vec2 uResolution;
uniform float uCellSize;
uniform float uAtlasCount;
uniform float uContrast;
uniform float uSaturation;
uniform float uBrightness;
uniform int uColorMode;

varying vec2 vUv;

vec3 adjustColor(vec3 color, float contrast, float saturation, float brightness) {
  vec3 c = color * brightness;
  c = (c - 0.5) * contrast + 0.5;
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(lum), c, saturation);
  return clamp(c, 0.0, 1.0);
}

void main() {
  vec2 cellDims = vec2(uCellSize, uCellSize * 1.15);
  vec2 gridCount = floor(uResolution / cellDims);
  vec2 cellCoord = floor(vUv * gridCount);
  vec2 cellCenterUv = (cellCoord + 0.5) / gridCount;
  vec2 localUv = fract(vUv * gridCount);

  // Sample 5-tap subpixel average inside each cell for anti-aliased high-detail features
  vec2 texel = 0.25 / gridCount;
  vec3 s0 = texture2D(tDiffuse, cellCenterUv).rgb;
  vec3 s1 = texture2D(tDiffuse, cellCenterUv + vec2(-texel.x, -texel.y)).rgb;
  vec3 s2 = texture2D(tDiffuse, cellCenterUv + vec2( texel.x, -texel.y)).rgb;
  vec3 s3 = texture2D(tDiffuse, cellCenterUv + vec2(-texel.x,  texel.y)).rgb;
  vec3 s4 = texture2D(tDiffuse, cellCenterUv + vec2( texel.x,  texel.y)).rgb;
  vec3 rawColor = (s0 * 2.0 + s1 + s2 + s3 + s4) / 6.0;

  vec3 gradedColor = adjustColor(rawColor, uContrast, uSaturation, uBrightness);
  float lum = dot(gradedColor, vec3(0.299, 0.587, 0.114));

  // Keep deep background pure obsidian black
  if (lum < 0.025) {
    gl_FragColor = vec4(0.018, 0.018, 0.022, 1.0);
    return;
  }

  float charIdx = floor(clamp(lum, 0.0, 0.999) * uAtlasCount);
  float atlasU = (charIdx + localUv.x) / uAtlasCount;
  vec2 atlasUv = vec2(atlasU, localUv.y);

  float glyphMask = texture2D(tFontAtlas, atlasUv).r;

  vec3 themeColor = gradedColor;
  if (uColorMode == 1) {
    themeColor = vec3(0.12, 1.0, 0.42) * (lum * 1.35);
  } else if (uColorMode == 2) {
    themeColor = vec3(1.0, 0.68, 0.14) * (lum * 1.35);
  } else if (uColorMode == 3) {
    themeColor = vec3(0.94, 0.96, 1.0) * (lum * 1.32);
  }

  // Blend crisp glyph foreground with subtle dark cell backing to preserve smooth shading gradients
  vec3 bgTint = themeColor * 0.14;
  vec3 fgTint = themeColor * (1.18 + lum * 0.22);
  vec3 finalRgb = mix(bgTint, fgTint, glyphMask);

  gl_FragColor = vec4(clamp(finalRgb, 0.0, 1.0), 1.0);
}

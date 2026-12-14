function surfaceMap(g,bytes,n){
  const map=B.RawTexture.CreateRGBATexture(bytes,n,n,g.scene,false,false,B.Texture.NEAREST_SAMPLINGMODE);
  map._dwKeep=true;
  map.anisotropicFilteringLevel=1;
  map.pixels=bytes;
  return map;
}

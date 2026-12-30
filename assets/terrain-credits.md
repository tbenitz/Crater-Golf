# Terrain material sources

Adapted from Poly Haven under [CC0](https://polyhaven.com/license) using the supplied Natural Ground and Open Skies and Daylight collections.

- [Grass Ground](https://polyhaven.com/a/grass_ground) by Charlotte Baglioni. Albedo, OpenGL normals and occlusion/roughness.
- [Sand 01](https://polyhaven.com/a/sand_01) and [Brown Mud Rocks 01](https://polyhaven.com/a/brown_mud_rocks_01) by Rob Tuytel. Albedo.
- [Kloppenheim 05 (Pure Sky)](https://polyhaven.com/a/kloppenheim_05_puresky) by Greg Zaal and Jarod Guest. Upper hemisphere for lowland and ocean skies.
- [Drakensberg Solitary Mountain (Pure Sky)](https://polyhaven.com/a/drakensberg_solitary_mountain_puresky) by Dimitrios Savva and Jarod Guest. Reduced resolution HDR environment.

The terrain-grain texture stores individual monochrome turf, sand and earth detail layers in the red, green and blue channels. The shaders apply color, mowing, weather and terrain edits at runtime.

The mountain panorama in terrain-range.jpg was generated for Crater Golf.

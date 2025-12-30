
// import * as THREE from 'three';
// import {TransformControls} from 'three/addons/controls/TransformControls.js';
// import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';


// // Scene setup
// const scene = new THREE.Scene();
// const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
// const renderer = new THREE.WebGLRenderer();
// renderer.setSize(window.innerWidth, window.innerHeight);
// document.body.appendChild(renderer.domElement);

// // Create a mesh
// const geometry = new THREE.BoxGeometry();
// const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
// const cube = new THREE.Mesh(geometry, material);
// scene.add(cube);

// camera.position.z = 5;

// // Add OrbitControls first
// const orbitControls = new OrbitControls(camera, renderer.domElement);
// orbitControls.enabled = true;

// // Add controls CORRECTLY
// const controls = new TransformControls(camera, renderer.domElement)
// controls.attach(cube)
// scene.add(controls.getHelper())
// // IMPORTANT: Add controls DOM element to renderer, not to scene
// // renderer.domElement.appendChild(controls.domElement);

// // Attach to the cube
// // controls.attach(cube);

// // Disable OrbitControls when transforming
// controls.addEventListener('dragging-changed', (event) => {
//     orbitControls.enabled = !event.value;
// });

// // Keyboard controls
// window.addEventListener('keydown', (event) => {
//     if (!controls.dragging) {
//         switch (event.key.toLowerCase()) {
//             case 'g':
//                 controls.setMode('translate');
//                 break;
//             case 'r':
//                 controls.setMode('rotate');
//                 break;
//             case 's':
//                 controls.setMode('scale');
//                 break;
//         }
//     }
// });

// // Animation loop
// function animate() {
//     requestAnimationFrame(animate);
//     renderer.render(scene, camera);
// }
// animate();


import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import axios from 'axios';
import { TextureLoader } from 'three';
// import { TransformControls } from 'three/examples/jsm/Addons.js';

let geometryMaterialMap = {};
const METER_TO_FEET = 3.28084; // 1 meter = 3.28084 feet
const FEET_TO_METERS = 1 / METER_TO_FEET; // 1 foot = 0.3048 meters


let PRODUCT_ID_LIST = {
  // Sofas
  "sofa": "627b84a263b66b41451bacb8", // Default sofa (3-seater)
  "2_seater_sofa": "648b09e8066ae063e4db92f6",
  "3_seater_sofa": "627b84a263b66b41451bacb8",
  "lShaped": "6447ac36251ada179d307553",
  "arm_chair": "5c626969eba38601f2601422",
  
  // Tables - with defaults
  "table": "65ddcf589ed2f23e567031c7", // Default table (console)
  "side_table": "5cd3ce1524964902b4a0eef1",
  "coffee_table": "6346719262722c5cf449278d",
  "console": "65ddcf589ed2f23e567031c7",
  "dining_table": "6450cee545443f2d2fe1a709",
  
  // Electronics
  "tv": "6107da4b95c2c37b464926aa",
  "television": "6107da4b95c2c37b464926aa", // Alias for tv
  
  // Bedroom
  "bed": "626a5a1602eefd31415ed650",
  "wardrobe": "648568efa4775e151bfe56b0",
  
  // Chairs
  "chair": "5e579ab133f1d4148e5c976d",
  
  // Kitchen & Storage - with defaults
  "storage": "648568efa4775e151bfe56b0", // Default storage (wardrobe)
  "cabinet": "60d1b39e6761fc24b628cf6f", // Default cabinet (base)
  "base_cabinet": "60d1b39e6761fc24b628cf6f",
  "wall_cabinet": "61ea3383a1c17e2262b1040f",
  "island": "5cc5a3239a643d5b09edc68d",
  "fridge": "5e84812de458b460f57fca9b",
  "refrigerator": "5e84812de458b460f57fca9b", // Alias for fridge
  "oven": "61f3ceaec8adbd2d8b405a71",
  "dishwasher": "5f911ee5d041355e50b6927a",
  "stove": "68275ef6534dc2dd607219d8",
  "sink": "611a4313727a8029b6184723",
  
  // Bathroom
  "vanity_unit": "5d9b1d3e3cc63e4db5447635",
  "bathtub": "6177e8ef814e4b1a9340cabd",
  "wc": "5eb53143d60364317d4c7b7c",
  
  // Architecture - with plural aliases
  "door": "5c88d35626971e68d364faf6",
  "doors": "5c88d35626971e68d364faf6", // Alias (plural)
  "window": "5de23b0b9745a61a28c2e0dd",
  "windows": "5de23b0b9745a61a28c2e0dd", // Alias (plural)
  "stairs": "5e045837e2f1fc7c7c252fd6",
  "opening": "667ab2649aab9c39a3725580",
  "openings": "667ab2649aab9c39a3725580", // Alias (plural)
  
  // Appliances
  "washer_dryer": "6059c96d6c70b520c3dfe8e4",
  
  // Decor
  "fireplace": "5e8db70280f0cf564362a457"
}

const API_URL = "https://neostaginggcp.foyr.com/api/fp/productcluster/getClusterData"
// Helper: Convert flat 16-element array to THREE.Matrix4
function arrayToMatrix4(arr) {
  const m = new THREE.Matrix4().fromArray(arr);
  return m;
}

// Helper: Create a box mesh with given dimensions and color
function createBox(dim, color = 0xcccccc) {
  const [w = 0.05, h = 0.05, d = 0.05] = dim;
  const geometry = new THREE.BoxGeometry(w, h, d);
  const material = new THREE.MeshStandardMaterial({ color });
  return new THREE.Mesh(geometry, material);
}

function adjustObjectTransform(transform, objectHeight) {
  if (!transform || transform.length !== 16) return transform;
  const t = [...transform];

  // Set absolute Y position to half object height
  // This makes object sit exactly on floor
  t[13] = ((objectHeight || 0) / 2);

  return t;
}

// For walls (position at full height)

function adjustWallTransform(transform, wallHeight, colorKey, objectHeight) {
  if (!transform || transform.length !== 16) return transform;
  const t = [...transform];

  // Convert values to feet
  const wallHeightFt = wallHeight * METER_TO_FEET;
  const objectHeightFt = (objectHeight || 0);

  // Convert all position components (x,y,z) from meters to feet
  t[12] *= METER_TO_FEET; // X position
  t[13] *= METER_TO_FEET; // Y position (height)
  t[14] *= METER_TO_FEET; // Z position

  if (colorKey === 'wall') {
    t[13] = wallHeightFt / 2 || 0;
  } else if (colorKey === 'window') {
    t[13] += wallHeightFt / 2 + objectHeightFt / 2;
  } else {
    t[13] += wallHeightFt / 2 + objectHeightFt / 2;
  }

  return t;
}


async function fetchDrcBuffer(url, retries = 3) {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.arrayBuffer();
  } catch (error) {
    if (retries > 0) {
      await new Promise(resolve => setTimeout(resolve, 1000 * (4 - retries)));
      return fetchDrcBuffer(url, retries - 1);
    }
    throw new Error(`Failed to load DRC after 3 attempts: ${url}`);
  }
}

function createFallbackGeometry() {
  console.warn('Creating fallback geometry');
  return new THREE.BufferGeometry(); // Empty geometry as fallback
}

async function createObjectMesh(objectName) {
  const productId = PRODUCT_ID_LIST[objectName];
  if (!productId) {
    console.warn(`No product ID found for ${objectName}`);
    return null;
  }


  try {
    // 1. Fetch product data
    const response = await axios({
      method: 'get',
      url: `${API_URL}?product=${productId}`,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': '9tOkcLGiN~9OyNzGgK4aBPLJC~vJIoF1vb3LYCEYclv'
      }
    });

    const data = response.data;
    if (!data?.data?.[0]) {
      console.warn(`Invalid data structure for ${objectName}`);
      console.warn(`No valid data found for ${objectName}`);
      return null;
    }

    // 2. Extract geometry and material information
    const geometryDrcMap = {};
    const materialMap = {};
    const children = data.data[0].productClusterMetadata?.scene?.children?.[0]?.children || [];

    const childrenPivotCenter = data.data[0].productClusterMetadata?.scene?.children?.[0]?.captured2DInfo?.box3Info?.center;

    children.forEach((grandchild, index) => {
      const geometryName = extractName(grandchild.geom);
      const materialName = extractName(grandchild.material);

      if (geometryName) {
        const drcPath = data.data[0].productClusterMetadata?.templateMap?.[0]?.templateMetadata
            ?.assetGroupMap?.[0]?.assetMetadata?.webglasset?.geometries?.[geometryName]?.drcpath;
        geometryDrcMap[geometryName] = drcPath;
      }

      if (materialName) {
        const materialDef = data.data[0].productClusterMetadata?.templateMap?.[0]?.templateMetadata
            ?.assetGroupMap?.[0]?.assetMetadata?.webglasset?.materials?.[materialName];
        materialMap[materialName] = materialDef;
      }
    });

    // 3. Load and process assets
    const { bufferGeometry, materials } = await loadAndProcessAssets(geometryDrcMap, materialMap);

    // 4. Create the complete mesh
    const group = new THREE.Object3D();
    const fallbackMaterial = new THREE.MeshStandardMaterial({ 
      color: 0xcccccc,
      roughness: 0.7,
      metalness: 0.1
    });

    for (let i = 0; i < children.length; i++) {
      const grandchild = children[i];
      const geometryName = extractName(grandchild.geom);
      const materialName = extractName(grandchild.material);

      if (!geometryName) continue;

      const geometry = bufferGeometry[geometryName];
      if (!geometry) continue;

      // Get material or use fallback
      let material = materialName ? materials[materialName] : null;
      if (!material) {
        material = fallbackMaterial;
      }

      const mesh = new THREE.Mesh(geometry, material);

      // Apply transformation if available
      if (grandchild.transform) {
        mesh.applyMatrix4(arrayToMatrix4(grandchild.transform));
      }

      group.add(mesh);
    }

    group.userData.boxCenter = new THREE.Vector3(
      childrenPivotCenter?.[0] || 0,
      childrenPivotCenter?.[1] || 0,
      childrenPivotCenter?.[2] || 0
    );
    group.userData.objectName = objectName;

    // 5. Return the complete object
    if (group.children.length === 0) {
      console.warn(`No meshes created for ${objectName}`);
      return null;
    }

    return group;

  } catch (error) {
    console.error(`Error loading ${objectName}:`, error.message);
    return null;
  }
}

// Helper function to load and process all assets
async function loadAndProcessAssets(geometryDrcMap, materialMap) {
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('https://www.gstatic.com/draco/v1/decoders/');

  try {
    // 1. Load all geometries
    const bufferGeometry = {};
    for (const [name, url] of Object.entries(geometryDrcMap)) {
      try {
        const buffer = await fetchDrcBuffer(url);
        const geometry = await decodeGeometry(buffer, dracoLoader);
        bufferGeometry[name] = geometry;
      } catch (error) {
        console.error(`Failed to load geometry ${name}:`, error);
        bufferGeometry[name] = createFallbackGeometry();
      }
    }

    // 2. Process all materials
    const materials = {};
    for (const [name, materialDef] of Object.entries(materialMap)) {
      try {
        materials[name] = await createMaterial(materialDef);
        // console.log(`Material ${name} created successfully`);
      } catch (error) {
        console.error(`Failed to create material ${name}:`, error);
        materials[name] = new THREE.MeshStandardMaterial({ color: 0xff00ff }); // Fallback
      }
    }

    return { bufferGeometry, materials };

  } finally {
    dracoLoader.dispose();
  }
}

async function decodeGeometry(buffer, dracoLoader) {
  // Modern Three.js (r125+) with async support
  if (typeof dracoLoader.decodeGeometryAsync === 'function') {
    return await dracoLoader.decodeGeometryAsync(buffer);
  }
  // Legacy Three.js versions
  else {
    return await new Promise((resolve, reject) => {
      dracoLoader.decodeDracoFile(buffer, (geometry) => {
        if (geometry) resolve(geometry);
        else reject(new Error('DRC decode failed'));
      });
    });
  }
}

// Helper to create Three.js material from definition
// async function createMaterial(materialDef) {
//   let texture = null;
//   if (materialDef.map) {

//     try {
//       const loader = new THREE.TextureLoader();
//       texture = await loader.loadAsync(materialDef.map);
//     } catch (e) {
//       console.warn(`Texture load failed for ${materialDef.name}:`, e.message);
//     }
//     // texture = await new THREE.TextureLoader().loadAsync(materialDef.map);
//     // if (materialDef.wrapS) texture.wrapS = materialDef.wrapS;
//     // if (materialDef.wrapT) texture.wrapT = materialDef.wrapT;
//     // if (materialDef.repeat) texture.repeat.set(...materialDef.repeat);
//   }

//   // Fix color input
//   let color = 0xffffff;
//   if (Array.isArray(materialDef.color)) {
//     // API gives [1,1,1] (normalized), convert to 0–255
//     color = new THREE.Color(materialDef.color[0], materialDef.color[1], materialDef.color[2]);
//   } else if (typeof materialDef.color === "string" || typeof materialDef.color === "number") {
//     color = new THREE.Color(materialDef.color);
//   }

//   return new THREE.MeshStandardMaterial({
//     name: materialDef.name,
//     color,
//     map: texture,
//     transparent: materialDef.transparent || false,
//     opacity: materialDef.opacity ?? 1.0,
//     side: materialDef.side === 'double' ? THREE.DoubleSide : THREE.FrontSide
//   });
// }

async function createMaterial(materialDef) {
  let texture = null;

  if (materialDef.map) {
    try {
      const loader = new THREE.TextureLoader();
      texture = await loader.loadAsync(materialDef.map);
      texture.colorSpace = THREE.SRGBColorSpace; // ensure correct gamma
    } catch (e) {
      console.warn(`Texture load failed for ${materialDef.map}:`, e.message);
    }
  }

  // Convert color arrays ([1,1,1]) into THREE.Color
  const parseColor = (arr, fallback = 0xffffff) =>
    Array.isArray(arr) ? new THREE.Color(arr[0], arr[1], arr[2]) : new THREE.Color(fallback);

  const color = parseColor(materialDef.color);
  const emissive = parseColor(materialDef.emissive, 0x000000);
  const specular = parseColor(materialDef.specular, 0x111111);

  // Choose material type dynamically
  let material;
  switch (materialDef.materialType) {
    case "MeshPhongMaterial":
      material = new THREE.MeshPhongMaterial({
        name: materialDef.name,
        color,
        emissive,
        specular,
        shininess: materialDef.shininess ?? 30,
        map: texture,
        transparent: materialDef.transparent ?? false,
        opacity: materialDef.opacity ?? 1.0,
        reflectivity: materialDef.reflectivity ?? 1.0,
        side: materialDef.side === 2 ? THREE.DoubleSide : THREE.FrontSide,
      });
      break;

    case "MeshStandardMaterial":
      material = new THREE.MeshStandardMaterial({
        name: materialDef.name,
        color,
        emissive,
        map: texture,
        roughness: materialDef.roughness ?? 0.5,
        metalness: materialDef.metalness ?? 0.0,
        transparent: materialDef.transparent ?? false,
        opacity: materialDef.opacity ?? 1.0,
        side: materialDef.side === 2 ? THREE.DoubleSide : THREE.FrontSide,
      });
      break;

    default:
      // fallback if unknown type
      material = new THREE.MeshBasicMaterial({
        name: materialDef.name,
        color,
        map: texture,
        side: materialDef.side === 2 ? THREE.DoubleSide : THREE.FrontSide,
      });
  }

  return material;
}


function extractName(fullName) {
  if (!fullName) return null;
  const parts = fullName.split('/');
  return parts.length > 1 ? parts[1] : fullName;
}


// async function processMaterials(materials) {
//     const materialEntries = await Promise.all(
//         Object.entries(materials).map(async ([key, materialDef]) => {

//             let texture = null;
//             if (materialDef.map) {
//                 try {
//                     texture = await loadNodeTexture(materialDef.map);
//                     console.log(`Loaded texture for ${key}`);
//                 } catch (e) {
//                     console.warn(`Texture load failed for ${key}:`, e.message);
//                 }
//             }

//             return [
//                 key,
//                 new THREE.MeshStandardMaterial({
//                     name: materialDef.name || key,
//                     side: materialDef.side || THREE.FrontSide,
//                     color: new THREE.Color(materialDef.color || 0xffffff),
//                     emissive: new THREE.Color(materialDef.emissive || 0x000000),
//                     opacity: materialDef.opacity ?? 1,
//                     transparent: materialDef.transparent || false,
//                     map: texture || null,
//                     roughness: materialDef.roughness ?? 0.7,
//                     metalness: materialDef.metalness ?? 0.0,
//                     wireframe: materialDef.wireframe || false
//                 })
//             ];
//         })
//     );

//     geometryMaterialMap.meshStandardMaterial = Object.fromEntries(materialEntries);
// }


// async function loadNodeTexture(textureDef) {

//     if (!textureDef.url) return null;

//     try {
//         const texture = await new THREE.TextureLoader().loadAsync(textureDef.url);
//         if (textureDef.wrapS) texture.wrapS = textureDef.wrapS;
//         if (textureDef.wrapT) texture.wrapT = textureDef.wrapT;
//         if (textureDef.repeat) texture.repeat.set(textureDef.repeat[0], textureDef.repeat[1]);
//         return texture;
//     } catch (error) {
//         console.warn('Texture load error:', error);
//         return null;
//     }
// }

// async function loadAndProcessAssets(geometryDrcMap) {
//     try {
//         // 1. Load all DRC geometries
//         const bufferGeometries = await loadDracoGeometries(geometryDrcMap);

//         // // Map buffer geometries to their keys
//         // Object.keys(geometryDrcMap).forEach((key, idx) => {
//         //     bufferGeometries[key] = bufferGeometries[idx];
//         // });
//         // geometryMaterialMap.bufferGeometry = bufferGeometries;

//         // // 2. Process materials
//         // await processMaterials(geometryMaterialMap.material);

//         // console.log('Asset loading complete:', {
//         //     geometries: Object.keys(geometryMaterialMap.bufferGeometry).length,
//         //     materials: Object.keys(geometryMaterialMap.meshStandardMaterial).length
//         // });

//         return bufferGeometries;

//     } catch (error) {
//         console.error('Asset loading failed:', error);
//         throw error;
//     }

// }




// Main function to set up the scene
async function main() {
  // Scene setup
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf0f0f0);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 10, 20);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);

  // Controls
  const orbitControls = new OrbitControls(camera, renderer.domElement);

  // Lighting
  scene.add(new THREE.AmbientLight(0xffffff, 0.7));
  const dirLight = new THREE.DirectionalLight(0xffffff, 0.7);
  dirLight.position.set(10, 20, 10);
  scene.add(dirLight);

  // Helpers
  scene.add(new THREE.GridHelper(
    50 * METER_TO_FEET, // ~50ft (originally 50m)
    50,
    0x888888,
    0x888888
  )); scene.add(new THREE.AxesHelper(5));

  // Use sample data (replace with your actual fetch call)
  const data = await fetch('/lidarbathroom.json').then(res => res.json());
  const meta = data.metadata;


  function getMaxWallHeight() {
    let maxWallHeight = Math.max(...meta.walls.map(wall => wall.dimensions[1]));
    return maxWallHeight;
  }

  let maxWallHeight = getMaxWallHeight();
  // const maxWallHeight = 4.75;

  const colorMap = {
    wall: 0x888888,
    doors: 0xffd700,
    window: 0xffd700,
    opening: 0xffd700,
    sofa: 0x8b4513,
    chair: 0x4682b4,
    table: 0xdeb887,
    storage: 0x228b22,
    television: 0x000000,
    refrigerator: 0x808080,
    floor: 0xdddddd,
    bed: 0xff69b4
  };

  const selectableMeshes = [];
  let selectedMesh = null;
  let previousMaterial = null;
  let previousMaterials = null;

  function addMesh(dataArray, colorKey) {
    for (const item of dataArray || []) {
      if (item.dimensions && item.transform) {
        // Convert dimensions (m → ft)
        const dimensionsFt = item.dimensions.map(d => d * METER_TO_FEET);

        // Create mesh with converted dimensions
        const mesh = createBox(dimensionsFt, colorMap[colorKey] || 0xcccccc);

        // Apply converted transform
        item.transform = adjustWallTransform(item.transform, maxWallHeight, colorKey, dimensionsFt[1]);
        mesh.applyMatrix4(arrayToMatrix4(item.transform));

        // Store both original (m) & converted (ft) dimensions
        mesh.userData = {
          category: colorKey,
          dimensionsMeters: item.dimensions,
          dimensionsFeet: dimensionsFt
        };

        scene.add(mesh);
        selectableMeshes.push(mesh);
      }
    }
  }

  async function addApertureMesh(dataArray, colorKey) {
    for (const item of dataArray || []) {
      if (item.dimensions && item.transform) {
        // Convert dimensions (m → ft)
        const dimensionsFt = item.dimensions.map(d => d * METER_TO_FEET);

        // Create temporary box with converted dimensions
        const tempBox = createBox(dimensionsFt, colorMap[colorKey] || 0xcccccc);
        tempBox.material.transparent = true;
        tempBox.material.opacity = 0.5;
        tempBox.material.depthTest = false;
        tempBox.visible = false; // Hide initially

        // Convert transform to feet
        const transformMatrix = arrayToMatrix4(item.transform);
        transformMatrix.elements[12] *= METER_TO_FEET; // X
        transformMatrix.elements[13] *= METER_TO_FEET; // Y
        transformMatrix.elements[14] *= METER_TO_FEET; // Z

        // Position temp box (in feet space)
        tempBox.applyMatrix4(transformMatrix);
        tempBox.position.y += (maxWallHeight * METER_TO_FEET) / 2;
        tempBox.updateMatrixWorld();
        scene.add(tempBox);
        selectableMeshes.push(tempBox);

        try {
          const objectMesh = await createObjectMesh(colorKey);
          if (objectMesh) {
            console.log(`\n========== Scaling ${colorKey} ==========`);
            
            // STEP 1: Get original bounding box at origin
            objectMesh.position.set(0, 0, 0);
            objectMesh.rotation.set(0, 0, 0);
            objectMesh.scale.set(1, 1, 1);
            objectMesh.updateMatrixWorld(true);

            const originalBbox = new THREE.Box3().setFromObject(objectMesh);
            const originalSize = new THREE.Vector3();
            const originalCenter = new THREE.Vector3();
            originalBbox.getSize(originalSize);
            originalBbox.getCenter(originalCenter);

            console.log(`Original size:`, originalSize);
            console.log(`Original center:`, originalCenter);
            console.log(`Target dimensions:`, dimensionsFt);

            // STEP 2: Calculate scale factors
            const scaleX = dimensionsFt[0] / originalSize.x;
            const scaleY = dimensionsFt[1] / originalSize.y;
            const scaleZ = dimensionsFt[2] / originalSize.z;
            
            console.log(`Scale factors: X=${scaleX.toFixed(3)}, Y=${scaleY.toFixed(3)}, Z=${scaleZ.toFixed(3)}`);
            
            objectMesh.scale.set(scaleX, scaleY, scaleZ);
            objectMesh.updateMatrixWorld(true);

            // STEP 3: Get bounding box after scaling (still at origin)
            const scaledBbox = new THREE.Box3().setFromObject(objectMesh);
            const scaledCenter = new THREE.Vector3();
            scaledBbox.getCenter(scaledCenter);
            
            console.log(`Scaled center:`, scaledCenter);

            // STEP 4: Center the object at origin (compensate for non-centered pivot)
            objectMesh.position.set(-scaledCenter.x, -scaledCenter.y, -scaledCenter.z);
            objectMesh.updateMatrixWorld(true);

            // STEP 5: Get tempBox center for alignment
            const tempBbox = new THREE.Box3().setFromObject(tempBox);
            const tempCenter = new THREE.Vector3();
            tempBbox.getCenter(tempCenter);
            
            console.log(`TempBox center:`, tempCenter);

            // STEP 6: Position object at tempBox center
            objectMesh.position.copy(tempCenter);
            objectMesh.quaternion.copy(tempBox.quaternion);
            objectMesh.updateMatrixWorld(true);

            // Verify final alignment
            const finalBbox = new THREE.Box3().setFromObject(objectMesh);
            const finalSize = new THREE.Vector3();
            finalBbox.getSize(finalSize);
            console.log(`Final size:`, finalSize);
            console.log(`Size match - X: ${Math.abs(finalSize.x - dimensionsFt[0]).toFixed(3)}, Y: ${Math.abs(finalSize.y - dimensionsFt[1]).toFixed(3)}, Z: ${Math.abs(finalSize.z - dimensionsFt[2]).toFixed(3)}`);

            objectMesh.userData = {
              category: colorKey,
              dimensions: item.dimensions,
              dimensionsInFeet: dimensionsFt,
              isRealObject: true,
              originalTransform: item.transform
            };

            objectMesh.visible = true;
            scene.add(objectMesh);
            selectableMeshes.push(objectMesh);

          } else {
            tempBox.visible = true;
          }
        } catch (error) {
          console.error(`Error loading ${colorKey}:`, error.message);
          tempBox.visible = true;
        }
      }
    }
  }

  // Debug function to see what's happening at each step

  // async function addApertureMesh(dataArray, colorKey) {
  //   for (const item of dataArray || []) {
  //     if (!item.dimensions || !item.transform) continue;

  //     const dimensionsFt = item.dimensions.map(d => d * METER_TO_FEET);
  //     const transformMatrix = arrayToMatrix4(item.transform);

  //     // Convert translation (meters → feet)
  //     transformMatrix.elements[12] *= METER_TO_FEET;
  //     transformMatrix.elements[13] *= METER_TO_FEET;
  //     transformMatrix.elements[14] *= METER_TO_FEET;

  //     // ---------------------------------------
  //     // TEMP BOX
  //     // ---------------------------------------
  //     const tempBox = createBox(dimensionsFt, colorMap[colorKey] || 0xcccccc);
  //     tempBox.material.transparent = true;
  //     tempBox.material.opacity = 0.5;
  //     tempBox.material.depthTest = false;
  //     tempBox.visible = false;

  //     tempBox.applyMatrix4(transformMatrix);
  //     tempBox.position.y += (maxWallHeight * METER_TO_FEET) / 2;
  //     tempBox.updateMatrixWorld();

  //     scene.add(tempBox);
  //     selectableMeshes.push(tempBox);

  //     // ---------------------------------------
  //     // LOAD REAL PRODUCT
  //     // ---------------------------------------
  //     try {
  //       const objectMesh = await createObjectMesh(colorKey);
  //       if (!objectMesh) {
  //         tempBox.visible = true;
  //         continue;
  //       }

  //       // --------------------------------------------------
  //       // STEP 1 — NORMALIZE: compute bounding box
  //       // --------------------------------------------------
  //       objectMesh.updateMatrixWorld(true);

  //       const bbox = new THREE.Box3().setFromObject(objectMesh);
  //       const size = new THREE.Vector3();
  //       bbox.getSize(size);

  //       // Avoid divide-by-zero
  //       if (size.x === 0 || size.y === 0 || size.z === 0) {
  //         console.warn(`Invalid bounding box for ${colorKey}`);
  //         tempBox.visible = true;
  //         continue;
  //       }

  //       // --------------------------------------------------
  //       // STEP 2 — Compute scaling ratios
  //       // --------------------------------------------------
  //       const scaleX = dimensionsFt[0] / size.x;
  //       const scaleY = dimensionsFt[1] / size.y;
  //       const scaleZ = dimensionsFt[2] / size.z;

  //       // Non-uniform scaling (best fit for lidar footprint)
  //       objectMesh.scale.set(scaleX, scaleY, scaleZ);

  //       objectMesh.updateMatrixWorld(true);

  //       // --------------------------------------------------
  //       // STEP 3 — Center the model BEFORE transform
  //       // --------------------------------------------------
  //       const centeredBox = new THREE.Box3().setFromObject(objectMesh);
  //       const center = new THREE.Vector3();
  //       centeredBox.getCenter(center);

  //       objectMesh.position.sub(center);

  //       // --------------------------------------------------
  //       // STEP 4 — Apply LIDAR transform
  //       // --------------------------------------------------
  //       objectMesh.applyMatrix4(transformMatrix);

  //       // Vertical offset (consistent with temp box)
  //       objectMesh.position.y += (maxWallHeight * METER_TO_FEET) / 2;

  //       // --------------------------------------------------
  //       // STEP 5 — Metadata
  //       // --------------------------------------------------
  //       Object.assign(objectMesh.userData, {
  //         category: colorKey,
  //         dimensions: item.dimensions,
  //         dimensionsInFeet: dimensionsFt,
  //         isRealObject: true,
  //         originalTransform: item.transform,
  //         appliedScale: { x: scaleX, y: scaleY, z: scaleZ }
  //       });

  //       objectMesh.updateMatrixWorld(true);

  //       objectMesh.visible = true;
  //       scene.add(objectMesh);
  //       selectableMeshes.push(objectMesh);

  //     } catch (err) {
  //       console.error(`Error loading ${colorKey}:`, err);
  //       tempBox.visible = true;
  //     }
  //   }
  // }


  function debugObjectPlacement(objectMesh, tempBox, stepName) {
    console.log(`--- ${stepName} ---`);
    const bbox = new THREE.Box3().setFromObject(objectMesh);
    const size = new THREE.Vector3();
    bbox.getSize(size);
    console.log('Position:', objectMesh.position);
    console.log('Rotation:', objectMesh.rotation);
    console.log('Scale:', objectMesh.scale);
    console.log('Size:', size);

    // Visual debug - add a marker at current position
    const marker = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 16, 16),
      new THREE.MeshBasicMaterial({ color: Math.random() * 0xffffff })
    );
    marker.position.copy(objectMesh.position);
    scene.add(marker);
  }

  addMesh(meta.walls, 'wall');
  // addMesh(meta.windows, 'window');
  // addMesh(meta.openings, 'opening');
  addApertureMesh(meta.doors, 'doors');
  addApertureMesh(meta.windows, 'window');


  for (const obj of meta.objects || []) {
    if (obj.dimensions && obj.transform) {
      let cat = obj.category && Object.keys(obj.category)[0];
      
      // Check if storage has StorageType attribute and use cabinet product if it's a cabinet
      if (cat === 'storage' && obj.attributes?.StorageType === 'cabinet') {
        cat = 'cabinet';
        console.log(`Storage object has StorageType=cabinet, using cabinet product ID`);
      }
      
      const color = colorMap[obj.category && Object.keys(obj.category)[0]] || 0xcccccc;

      console.log(`\n========== Processing ${cat} ==========`);
      console.log(`Original dimensions (meters):`, obj.dimensions);

      // 1. Convert dimensions to feet
      const dimensionsInFeet = obj.dimensions.map(d => d * METER_TO_FEET);
      console.log(`Converted dimensions (feet):`, dimensionsInFeet);

      // Create temporary box with converted dimensions
      const tempBox = createBox(dimensionsInFeet, color);
      tempBox.material.transparent = true; // Make it transparent
      tempBox.material.opacity = 0.5; // Semi-transparent
      tempBox.material.depthTest = false; // Disable depth test for visibility
      tempBox.visible = false;

      // Convert transform to feet
      const transformMatrix = arrayToMatrix4(obj.transform);
      transformMatrix.elements[12] *= METER_TO_FEET; // X
      transformMatrix.elements[13] *= METER_TO_FEET; // Y
      transformMatrix.elements[14] *= METER_TO_FEET; // Z

      // Position temp box (in feet space)
      tempBox.applyMatrix4(transformMatrix);
      
      // Calculate Y-offset formula
      const wallHeightFt = maxWallHeight * METER_TO_FEET;
      const objectHeightFt = dimensionsInFeet[1]; // Y dimension (height)
      
      console.log(`\n--- Y-Offset Analysis ---`);
      console.log(`Max wall height (ft): ${wallHeightFt.toFixed(3)}`);
      console.log(`Object height (ft): ${objectHeightFt.toFixed(3)}`);
      console.log(`TempBox Y before offset: ${tempBox.position.y.toFixed(3)}`);
      
      // Formula: Adjusted for object height - works for both floor and wall-mounted objects
      const offset = (wallHeightFt - objectHeightFt) / 2;
      console.log(`Y-offset ((wallHeight-objHeight)/2): ${offset.toFixed(3)} → Would be Y: ${(tempBox.position.y + offset).toFixed(3)}`);
      
      // Apply Y offset
      tempBox.position.y += offset;
      tempBox.updateMatrixWorld();
      
      // Get tempBox bounding box to check if it's below floor
      const tempBbox = new THREE.Box3().setFromObject(tempBox);
      const tempBottomY = tempBbox.min.y;
      
      console.log(`TempBox bottom Y: ${tempBottomY.toFixed(3)}`);
      
      // Floor check: If object bottom is below floor (Y < 0), lift it to floor level
      if (tempBottomY < 0) {
        const floorCorrection = -tempBottomY; // Amount to lift
        tempBox.position.y += floorCorrection;
        tempBox.updateMatrixWorld();
        console.log(`⚠ Floor correction applied: +${floorCorrection.toFixed(3)} → New Y: ${tempBox.position.y.toFixed(3)}`);
      }
      
      console.log(`✓ Final TempBox Y: ${tempBox.position.y.toFixed(3)}`);
      
      scene.add(tempBox);
      selectableMeshes.push(tempBox);

      // 2. Load and position real object (already in feet units)
      try {
        const objectMesh = await createObjectMesh(cat);

        if (objectMesh) {
          console.log(`\n========== Scaling ${cat} ==========`);
          
          // STEP 1: Reset object to origin with no transformations
          objectMesh.position.set(0, 0, 0);
          objectMesh.rotation.set(0, 0, 0);
          objectMesh.scale.set(1, 1, 1);
          objectMesh.updateMatrixWorld(true);

          // STEP 2: Get original bounding box
          const originalBbox = new THREE.Box3().setFromObject(objectMesh);
          const originalSize = new THREE.Vector3();
          const originalCenter = new THREE.Vector3();
          originalBbox.getSize(originalSize);
          originalBbox.getCenter(originalCenter);

          console.log(`Original size:`, originalSize);
          console.log(`Original center:`, originalCenter);
          console.log(`Target dimensions:`, dimensionsInFeet);

          // STEP 3: Calculate scale factors
          const scaleX = dimensionsInFeet[0] / originalSize.x;
          const scaleY = dimensionsInFeet[1] / originalSize.y;
          const scaleZ = dimensionsInFeet[2] / originalSize.z;

          console.log(`Scale factors: X=${scaleX.toFixed(3)}, Y=${scaleY.toFixed(3)}, Z=${scaleZ.toFixed(3)}`);

          // Apply scale
          objectMesh.scale.set(scaleX, scaleY, scaleZ);
          objectMesh.updateMatrixWorld(true);

          // STEP 4: Get bounding box after scaling (still at origin)
          const scaledBbox = new THREE.Box3().setFromObject(objectMesh);
          const scaledSize = new THREE.Vector3();
          const scaledCenter = new THREE.Vector3();
          scaledBbox.getSize(scaledSize);
          scaledBbox.getCenter(scaledCenter);
          
          console.log(`Scaled size:`, scaledSize);
          console.log(`Scaled center:`, scaledCenter);

          // STEP 5: Center the object at origin (compensate for non-centered pivot)
          objectMesh.position.set(-scaledCenter.x, -scaledCenter.y, -scaledCenter.z);
          objectMesh.updateMatrixWorld(true);

          // STEP 6: Get tempBox center
          const tempBbox = new THREE.Box3().setFromObject(tempBox);
          const tempCenter = new THREE.Vector3();
          tempBbox.getCenter(tempCenter);
          
          console.log(`TempBox center:`, tempCenter);

          // STEP 7: Position object at tempBox center with rotation
          objectMesh.position.copy(tempCenter);
          objectMesh.quaternion.copy(tempBox.quaternion);
          objectMesh.updateMatrixWorld(true);

          // Verify final alignment
          const finalBbox = new THREE.Box3().setFromObject(objectMesh);
          const finalSize = new THREE.Vector3();
          const finalCenter = new THREE.Vector3();
          finalBbox.getSize(finalSize);
          finalBbox.getCenter(finalCenter);
          
          console.log(`\n--- Final Verification ---`);
          console.log(`Final size:`, finalSize);
          console.log(`Final center:`, finalCenter);
          console.log(`Size match - X: ${Math.abs(finalSize.x - dimensionsInFeet[0]).toFixed(3)}, Y: ${Math.abs(finalSize.y - dimensionsInFeet[1]).toFixed(3)}, Z: ${Math.abs(finalSize.z - dimensionsInFeet[2]).toFixed(3)}`);
          console.log(`Center match - X: ${Math.abs(finalCenter.x - tempCenter.x).toFixed(3)}, Y: ${Math.abs(finalCenter.y - tempCenter.y).toFixed(3)}, Z: ${Math.abs(finalCenter.z - tempCenter.z).toFixed(3)}`);

          objectMesh.userData = {
            category: cat,
            originalSize: originalSize,
            targetSize: dimensionsInFeet,
            scaleFactors: { x: scaleX, y: scaleY, z: scaleZ }
          };

          scene.add(objectMesh);
          selectableMeshes.push(objectMesh);
          
          console.log(`✓ ${cat} successfully added to scene\n`);
        } else {
          console.warn(`✗ ${cat} - objectMesh is null\n`);
          tempBox.visible = true;
        }
      } catch (error) {
        console.error(`✗ Error loading ${cat}:`, error.message);
        tempBox.visible = true; // Fallback
      }
    }
  }


  // Floors (as polygons)

  // Optimized floor creation using only dimensions and transform

  for (const floor of meta.floors || []) {
    if (!floor.dimensions || !floor.transform) continue;

    // Convert dimensions (meters to feet)
    const width = floor.dimensions[0] * METER_TO_FEET || 1;
    const height = floor.dimensions[1] * METER_TO_FEET || 1;

    const geometry = new THREE.PlaneGeometry(width, height);
    const material = new THREE.MeshStandardMaterial({
      color: 0xdddddd,
      side: THREE.DoubleSide
    });

    const mesh = new THREE.Mesh(geometry, material);

    // Directly convert transform matrix translation components (meters to feet)
    const transform = [...floor.transform]; // Create copy to avoid mutating original
    transform[12] *= METER_TO_FEET; // X position
    transform[13] *= METER_TO_FEET; // Y position
    transform[14] *= METER_TO_FEET; // Z position

    mesh.applyMatrix4(arrayToMatrix4(transform));

    // Adjust height using converted wall height
    mesh.position.y += (maxWallHeight * METER_TO_FEET) / 2;

    // Store both original and converted data
    mesh.userData = {
      category: 'floor',
      dimensions: floor.dimensions, // Original in meters
      dimensionsInFeet: [width, height], // Converted to feet
      originalTransform: floor.transform,
      convertedTransform: transform
    };

    scene.add(mesh);
    selectableMeshes.push(mesh);
  }


  // TransformControls setup
  const transformControls = new TransformControls(camera, renderer.domElement);

  // Add event listener for dragging changes
  transformControls.addEventListener('dragging-changed', (event) => {
    orbitControls.enabled = !event.value;
  });

  transformControls.addEventListener('change', () => {
    console.log('Transform changed');
    renderer.render(scene, camera);
  });

  window.transformControls = transformControls; // for debugging
  window.scene = scene; // for debugging
  console.log(transformControls instanceof THREE.Object3D); // 



  // Initially select first mesh
  if (selectableMeshes.length > 0) {
    selectMesh(selectableMeshes[0]);
  }

  // Handle resize
  window.addEventListener('resize', onWindowResize);
  function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  // Click to select / deselect
  renderer.domElement.addEventListener('pointerdown', (event) => {

    if (transformControls.dragging) return; // Ignore if dragging
    const mouse = new THREE.Vector2(
      (event.clientX / renderer.domElement.clientWidth) * 2 - 1,
      -(event.clientY / renderer.domElement.clientHeight) * 2 + 1
    );

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, camera);

    // Enable recursive checking to detect both groups and individual meshes
    const intersects = raycaster.intersectObjects(selectableMeshes, true);

    if (intersects.length > 0) {
      let selectedObject = intersects[0].object;

      // If we hit a child of a group, select the group instead
      while (selectedObject && !selectableMeshes.includes(selectedObject)) {
        selectedObject = selectedObject.parent;
      }

      if (selectedObject && selectableMeshes.includes(selectedObject)) {
        selectMesh(selectedObject);
        // transformControls.attach(selectedObject);
        // scene.add(transformControls); // Ensure controls are added to the scene
        console.log(`Selected: ${selectedObject.userData.category}`);
      } else {
        deselectMesh();
      }
    } else {
      deselectMesh();
    }
  });

  // Updated selection function to handle groups
  function selectMesh(object) {
    // Deselect current selection first
    deselectMesh();

    // Store previous materials for all meshes in object (group or single mesh)
    previousMaterials = [];

    if (object.isObject3D) {
      // For groups, store materials of all child meshes
      object.traverse((child) => {
        if (child.isMesh) {
          previousMaterials.push({
            mesh: child,
            color: child.material.color.clone(),
            emissive: child.material.emissive ? child.material.emissive.clone() : null
          });

          // Highlight the mesh
          child.material.color.setHex(0xff0000); // Red highlight
          if (child.material.emissive) {
            child.material.emissive.setHex(0x222222); // Slight emission
          }
        }
      });
    } else {
      // For single meshes
      previousMaterial = {
        color: object.material.color.clone(),
        emissive: object.material.emissive ? object.material.emissive.clone() : null
      };

      // Highlight the mesh
      object.material.color.setHex(0xff0000); // Red highlight
      if (object.material.emissive) {
        object.material.emissive.setHex(0x222222); // Slight emission
      }
    }
    selectedMesh = object;



    // Attach transform controls to the object (group or mesh)
    transformControls.attach(object);

    transformControls.setMode('translate'); // Default mode

    scene.add(transformControls.getHelper()); // Ensure controls are added to the scene


  }

  // Updated deselect function to handle groups
  function deselectMesh() {
    if (selectedMesh) {
      // Restore original materials
      if (selectedMesh.isObject3D && previousMaterials) {
        previousMaterials.forEach((matInfo) => {
          matInfo.mesh.material.color.copy(matInfo.color);
          if (matInfo.mesh.material.emissive && matInfo.emissive) {
            matInfo.mesh.material.emissive.copy(matInfo.emissive);
          }
        });
      } else if (previousMaterial) {
        selectedMesh.material.color.copy(previousMaterial.color);
        if (selectedMesh.material.emissive && previousMaterial.emissive) {
          selectedMesh.material.emissive.copy(previousMaterial.emissive);
        }
      }
    }

    // Detach controls
    transformControls.detach();
    selectedMesh = null;
    previousMaterial = null;
    previousMaterials = null;
  }

  // Initially select first mesh or group
  if (selectableMeshes.length > 0) {
    selectMesh(selectableMeshes[0]);
  }


  // // Keyboard shortcuts: G/R/S
  window.addEventListener('keydown', (event) => {
    if (event.key === 'g') transformControls.setMode('translate');
    else if (event.key === 'r') transformControls.setMode('rotate');
    else if (event.key === 's') transformControls.setMode('scale');
  });

  // Animate
  function animate() {
    requestAnimationFrame(animate);
    renderer.render(scene, camera);
  }
  animate();
}

main();


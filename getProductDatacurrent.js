// const axios = require('axios');
import axios from 'axios';
import fs from 'fs';
import { fileURLToPath } from 'url';

// Configuration
const API_URL = 'https://neostaginggcp.foyr.com/api/fp/productcluster/getClusterData';
const PRODUCT_ID = '5d9b1d3e3cc63e4db5447635';

// Function to extract the required data structure
function extractLidarData(apiResponse) {
    try {
        const data = apiResponse.data?.data?.[0];
        if (!data) {
            throw new Error('No data found in API response');
        }

        const productClusterMetadata = data.productClusterMetadata;
        const sceneChildren = productClusterMetadata?.scene?.children?.[0];

        if (!sceneChildren) {
            throw new Error('No scene children found');
        }

        // Extract target parent (prefer "floor" if available)
        const targetParents = sceneChildren.targetParents || {};
        const targetParent = targetParents['Option 1'] === 'floor' ? 'floor' :
            targetParents['Option 0'] === 'floor' ? 'floor' :
                Object.values(targetParents)[0] || 'floor';

        // Extract product info
        const productInfo = data.product || {};

        // Build the lidar_lsofa structure
        const lidarLsofa = {
            targetParent: targetParent,
            captured2DInfo: sceneChildren.captured2DInfo || {},
            elementCategory: sceneChildren.elementCategory || 'fixture',
            code: productInfo.code || 'CUSTM_07396_AJIA_MOSES',
            name: productInfo.name || 'custm_07396_ajia_moses',
            category: productInfo.category || '5c41cb52b155f904de1064d7',
            _id: productInfo._id || PRODUCT_ID,
            prodPartList: extractProdPartList(productClusterMetadata)
        };

        return {
            lidar_lsofa: lidarLsofa
        };

    } catch (error) {
        console.error('Error extracting lidar data:', error.message);
        return null;
    }
}

// Function to extract product part list with the correct structure
function extractProdPartList(productClusterMetadata) {
    const prodPartList = [];

    try {
        const templateMap = productClusterMetadata.templateMap?.[0];
        if (!templateMap) return prodPartList;

        const assetGroupMap = templateMap.templateMetadata?.assetGroupMap?.[0];
        if (!assetGroupMap) return prodPartList;

        const webglasset = assetGroupMap.assetMetadata?.webglasset;
        if (!webglasset) return prodPartList;

        const geometries = webglasset.geometries || {};
        const materials = webglasset.materials || {};

        // Process each geometry and find its corresponding material
        Object.entries(geometries).forEach(([geometryKey, geometryData]) => {
            try {
                // Find the corresponding material
                // Material keys usually match geometry keys with _MTL suffix
                let materialKey = geometryKey + '_MTL';
                let materialData = materials[materialKey];

                // If not found, try alternative naming patterns
                if (!materialData) {
                    // Try without the _MTL suffix
                    materialKey = Object.keys(materials).find(key =>
                        key.includes(geometryKey) || geometryKey.includes(key.replace('_MTL', ''))
                    );
                    materialData = materials[materialKey];
                }

                // Create the prodPart object
                const prodPart = {
                    drcFile: {
                        name: geometryData.name || geometryKey,
                        objpath: geometryData.objpath,
                        type: geometryData.type,
                        drcpath: geometryData.drcpath,
                        // Include optional fields if they exist
                        ...(geometryData.drc5p && { drc5p: geometryData.drc5p }),
                        ...(geometryData.drc20p && { drc20p: geometryData.drc20p }),
                        ...(geometryData.drc50p && { drc50p: geometryData.drc50p }),
                        ...(geometryData.boundbox && { boundbox: geometryData.boundbox }),
                        ...(geometryData.isOptimizable !== undefined && { isOptimizable: geometryData.isOptimizable }),
                        ...(geometryData.isDrcOptimized !== undefined && { isDrcOptimized: geometryData.isDrcOptimized })
                    },
                    texture: materialData ? {
                        color: materialData.color || [1, 1, 1],
                        map: materialData.map,
                        name: materialData.name,
                        type: materialData.type,
                        materialType: materialData.materialType || 'MeshPhongMaterial',
                        emissive: materialData.emissive || [0, 0, 0],
                        specular: materialData.specular || [0.06666666666666667, 0.06666666666666667, 0.06666666666666667],
                        shininess: materialData.shininess || 30,
                        isEnvEnabled: materialData.isEnvEnabled !== undefined ? materialData.isEnvEnabled : false,
                        side: materialData.side || 0,
                        opacity: materialData.opacity || 1,
                        transparent: materialData.transparent || false,
                        reflectivity: materialData.reflectivity || 1,
                        textureSize: materialData.textureSize || { x: 1, y: 1, z: 1 },
                        // Include optional texture fields
                        ...(materialData.optimizedMap && { optimizedMap: materialData.optimizedMap }),
                        ...(materialData.map256 && { map256: materialData.map256 }),
                        ...(materialData.mapPOT && { mapPOT: materialData.mapPOT })
                    } : {
                        // Fallback material if no material found
                        color: [1, 1, 1],
                        name: geometryKey + '_MTL',
                        type: 'material',
                        materialType: 'MeshPhongMaterial',
                        emissive: [0, 0, 0],
                        specular: [0.06666666666666667, 0.06666666666666667, 0.06666666666666667],
                        shininess: 30,
                        isEnvEnabled: false,
                        side: 0,
                        opacity: 1,
                        transparent: false,
                        reflectivity: 1,
                        textureSize: { x: 1, y: 1, z: 1 }
                    }
                };

                prodPartList.push(prodPart);

            } catch (error) {
                console.warn(`Error processing geometry ${geometryKey}:`, error.message);
            }
        });

        console.log(`Extracted ${prodPartList.length} product parts`);

    } catch (error) {
        console.error('Error extracting product part list:', error.message);
    }

    return prodPartList;
}

// Alternative method: Extract from scene children structure
function extractProdPartListFromScene(productClusterMetadata) {
    const prodPartList = [];

    try {
        const sceneChildren = productClusterMetadata?.scene?.children?.[0]?.children;
        if (!sceneChildren || !Array.isArray(sceneChildren)) return prodPartList;

        const templateMap = productClusterMetadata.templateMap?.[0];
        const assetGroupMap = templateMap?.templateMetadata?.assetGroupMap?.[0];
        const webglasset = assetGroupMap?.assetMetadata?.webglasset;

        if (!webglasset) return prodPartList;

        const geometries = webglasset.geometries || {};
        const materials = webglasset.materials || {};

        sceneChildren.forEach(child => {
            try {
                if (!child.geom || !child.material) return;

                // Extract geometry and material names from the paths
                const geomPath = child.geom;
                const materialPath = child.material;

                const geomName = geomPath.split('/').pop();
                const materialName = materialPath.split('/').pop();

                const geometryData = geometries[geomName];
                const materialData = materials[materialName];

                if (geometryData) {
                    const prodPart = {
                        drcFile: {
                            name: geometryData.name || geomName,
                            objpath: geometryData.objpath,
                            type: geometryData.type,
                            drcpath: geometryData.drcpath,
                            ...(geometryData.boundbox && { boundbox: geometryData.boundbox }),
                            ...(geometryData.isOptimizable !== undefined && { isOptimizable: geometryData.isOptimizable }),
                            ...(geometryData.isDrcOptimized !== undefined && { isDrcOptimized: geometryData.isDrcOptimized })
                        },
                        texture: materialData ? {
                            color: materialData.color || [1, 1, 1],
                            map: materialData.map,
                            name: materialData.name,
                            type: materialData.type,
                            materialType: materialData.materialType || 'MeshPhongMaterial',
                            emissive: materialData.emissive || [0, 0, 0],
                            specular: materialData.specular || [0.06666666666666667, 0.06666666666666667, 0.06666666666666667],
                            shininess: materialData.shininess || 30,
                            isEnvEnabled: materialData.isEnvEnabled !== undefined ? materialData.isEnvEnabled : false,
                            side: materialData.side || 0,
                            opacity: materialData.opacity || 1,
                            transparent: materialData.transparent || false,
                            reflectivity: materialData.reflectivity || 1,
                            textureSize: materialData.textureSize || { x: 1, y: 1, z: 1 },
                            ...(materialData.map256 && { map256: materialData.map256 })
                        } : {
                            color: [1, 1, 1],
                            name: materialName,
                            type: 'material',
                            materialType: 'MeshPhongMaterial',
                            emissive: [0, 0, 0],
                            specular: [0.06666666666666667, 0.06666666666666667, 0.06666666666666667],
                            shininess: 30,
                            isEnvEnabled: false,
                            side: 0,
                            opacity: 1,
                            transparent: false,
                            reflectivity: 1,
                            textureSize: { x: 1, y: 1, z: 1 }
                        }
                    };

                    prodPartList.push(prodPart);
                }

            } catch (error) {
                console.warn(`Error processing scene child:`, error.message);
            }
        });

        console.log(`Extracted ${prodPartList.length} product parts from scene children`);

    } catch (error) {
        console.error('Error extracting product parts from scene:', error.message);
    }

    return prodPartList;
}

// Main function to fetch and process data
async function fetchLidarData() {
    try {
        console.log(`Fetching data for product ID: ${PRODUCT_ID}`);

        const response = await axios.get(`${API_URL}?product=${PRODUCT_ID}`, {
            headers: {
                'Content-Type': 'application/json',
                // Add authorization if needed
                'Authorization': 'qqOlT7VcawePGLipkZfQVh_HSNNVpvLdEpdf4517DjJ'
            },
            timeout: 30000 // 30 second timeout
        });

        if (response.data.statusCode !== 200) {
            throw new Error(`API returned status: ${response.data.statusCode} - ${response.data.message}`);
        }

        console.log('Data fetched successfully, processing...');

        const extractedData = extractLidarData(response);

        if (extractedData) {
            console.log('Data extraction completed successfully!');
            return extractedData;
        } else {
            throw new Error('Failed to extract data from API response');
        }

    } catch (error) {
        console.error('Error fetching lidar data:', error.message);

        if (error.response) {
            console.error('Response status:', error.response.status);
            console.error('Response data:', error.response.data);
        } else if (error.request) {
            console.error('No response received:', error.request);
        }

        return null;
    }
}

// Debug function to inspect the API response structure
async function debugApiStructure() {
    try {
        const response = await axios.get(`${API_URL}?product=${PRODUCT_ID}`);
        const data = response.data;

        console.log('\n=== API RESPONSE STRUCTURE ===');
        console.log('Available keys:', Object.keys(data));
        console.log('Data array length:', data.data?.length);

        if (data.data?.[0]) {
            const firstItem = data.data[0];
            console.log('First item keys:', Object.keys(firstItem));

            // Check productClusterMetadata structure
            const pcm = firstItem.productClusterMetadata;
            if (pcm) {
                console.log('productClusterMetadata keys:', Object.keys(pcm));
                console.log('Scene children count:', pcm.scene?.children?.length);

                // Check templateMap structure
                console.log('TemplateMap count:', pcm.templateMap?.length);

                if (pcm.templateMap?.[0]) {
                    const template = pcm.templateMap[0];
                    console.log('Template keys:', Object.keys(template));

                    // Check assetGroupMap
                    console.log('AssetGroupMap count:', template.templateMetadata?.assetGroupMap?.length);

                    if (template.templateMetadata?.assetGroupMap?.[0]) {
                        const assetGroup = template.templateMetadata.assetGroupMap[0];
                        console.log('AssetGroup keys:', Object.keys(assetGroup));
                        console.log('WebGL asset geometries count:', Object.keys(assetGroup.assetMetadata?.webglasset?.geometries || {}).length);
                        console.log('WebGL asset materials count:', Object.keys(assetGroup.assetMetadata?.webglasset?.materials || {}).length);
                    }
                }
            }
        }

    } catch (error) {
        console.error('Debug error:', error.message);
    }
}

// Usage example
async function main() {
    // First, let's debug the API structure to understand the data better
    await debugApiStructure();

    // Then fetch and process the data
    const lidarData = await fetchLidarData();

    if (lidarData) {
        // Save to file (use imported fs in ESM)
        fs.writeFileSync('lidar_lsofa_data.json', JSON.stringify(lidarData, null, 2));
        console.log('Data saved to lidar_lsofa_data.json');

        // Log summary
        console.log('\n=== EXTRACTED DATA SUMMARY ===');
        console.log('Target Parent:', lidarData.lidar_lsofa.targetParent);
        console.log('Element Category:', lidarData.lidar_lsofa.elementCategory);
        console.log('Code:', lidarData.lidar_lsofa.code);
        console.log('Name:', lidarData.lidar_lsofa.name);
        console.log('Product Parts:', lidarData.lidar_lsofa.prodPartList.length);

        // Show first few product parts for verification
        console.log('\nFirst 3 product parts:');
        lidarData.lidar_lsofa.prodPartList.slice(0, 3).forEach((part, index) => {
            console.log(`  ${index + 1}. ${part.drcFile.name}`);
            console.log(`     DRC: ${part.drcFile.drcpath}`);
            console.log(`     Material: ${part.texture.name}`);
            if (part.texture.map) {
                console.log(`     Texture: ${part.texture.map}`);
            }
        });
    } else {
        console.log('Failed to fetch and process data');
    }
}

// Run if this file is executed directly
// Run if this file is executed directly (ES module)
const __filename = fileURLToPath(import.meta.url);
if (process.argv[1] === __filename) {
    main();
}

export { fetchLidarData, extractLidarData, PRODUCT_ID, API_URL };
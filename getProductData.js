// const axios = require('axios');
import axios from 'axios';
import fs from 'fs';
import { fileURLToPath } from 'url';
// Configuration
const API_URL = 'https://neostaginggcp.foyr.com/api/fp/productcluster/getClusterData';
const PRODUCT_ID = '6447ac36251ada179d307553';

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

// Function to extract product part list with geometry and material info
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

        // Get all geometry keys
        const geometryKeys = Object.keys(geometries);
        
        for (const geomKey of geometryKeys) {
            const geometry = geometries[geomKey];
            const materialKey = geomKey.replace('_MTL', '') + '_MTL';
            const material = materials[materialKey];

            if (geometry && material) {
                prodPartList.push({
                    drcFile: {
                        name: geometry.name,
                        objpath: geometry.objpath,
                        type: geometry.type,
                        drcpath: geometry.drcpath,
                        boundbox: geometry.boundbox || {
                            min: [-1, -1, -1],
                            max: [1, 1, 1]
                        },
                        isOptimizable: true,
                        isDrcOptimized: true
                    },
                    texture: {
                        color: material.color || [1, 1, 1],
                        map: material.map,
                        name: material.name,
                        type: material.type,
                        materialType: material.materialType || 'MeshStandardMaterial',
                        emissive: material.emissive || [0, 0, 0],
                        specular: material.specular || [0.06666666666666667, 0.06666666666666667, 0.06666666666666667],
                        shininess: material.shininess || 30,
                        isEnvEnabled: true,
                        side: material.side || 0,
                        opacity: material.opacity || 1,
                        transparent: material.transparent || false,
                        reflectivity: material.reflectivity || 0.01,
                        textureSize: material.textureSize || { x: 5, y: 5, z: 1 },
                        optimizedMap: material.optimizedMap,
                        map256: material.map256,
                        mapPOT: material.mapPOT
                    }
                });
            }
        }

    } catch (error) {
        console.error('Error extracting product part list:', error.message);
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
                'Authorization': "aRJEoLiatC7VmC3nTGdfTzxwc3S14AinrldRKUptWcI"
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

// Usage example
async function main() {
    const lidarData = await fetchLidarData();
    
    if (lidarData) {
        // Save to file or use the data
        fs.writeFileSync('lidar_lsofa_data.json', JSON.stringify(lidarData, null, 2));
        console.log('Data saved to lidar_lsofa_data.json');
        
        // Log some key information
        console.log('\nExtracted Data Summary:');
        console.log('Target Parent:', lidarData.lidar_lsofa.targetParent);
        console.log('Element Category:', lidarData.lidar_lsofa.elementCategory);
        console.log('Code:', lidarData.lidar_lsofa.code);
        console.log('Name:', lidarData.lidar_lsofa.name);
        console.log('Product Parts:', lidarData.lidar_lsofa.prodPartList.length);
        
        // Log dimensions
        const size = lidarData.lidar_lsofa.captured2DInfo?.size;
        if (size) {
            console.log('Dimensions (x, y, z):', size.x, size.y, size.z);
        }
    } else {
        console.log('Failed to fetch and process data');
    }
}

// Run if this file is executed directly (ES module)
const __filename = fileURLToPath(import.meta.url);
if (process.argv[1] === __filename) {
    main();
}

export { fetchLidarData, extractLidarData, PRODUCT_ID, API_URL };
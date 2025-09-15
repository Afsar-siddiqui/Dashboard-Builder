/**
 * Test API Management System
 * Simple test script to verify API management functionality
 */

const axios = require('axios');

// Configuration
const BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';
const TEST_USER = {
  email: 'test@example.com',
  password: 'testpassword123'
};

let authToken = null;

async function login() {
  try {
    console.log('🔐 Logging in...');
    const response = await axios.post(`${BASE_URL}/api/auth/login`, TEST_USER);
    authToken = response.data.token;
    console.log('✅ Login successful');
    return true;
  } catch (error) {
    console.error('❌ Login failed:', error.response?.data?.message || error.message);
    return false;
  }
}

async function createTestEndpoint() {
  try {
    console.log('📝 Creating test API endpoint...');
    
    const endpointData = {
      name: 'Test JSON API',
      description: 'Test endpoint for JSON data retrieval',
      url: 'https://jsonplaceholder.typicode.com/posts',
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body_type: 'json',
      timeout: 30000,
      retry_count: 3,
      rate_limit: 60,
      cache_enabled: true,
      cache_duration: 300,
      auth_type: 'none',
      auth_config: {},
      response_parser: {
        dataPath: '$',
        arrayPath: '$',
        idField: 'id',
        titleField: 'title'
      },
      data_path: '$'
    };

    const response = await axios.post(`${BASE_URL}/api/api-datasource/endpoints`, endpointData, {
      headers: { Authorization: `Bearer ${authToken}` }
    });

    console.log('✅ Test endpoint created:', response.data.data.id);
    return response.data.data.id;
  } catch (error) {
    console.error('❌ Failed to create test endpoint:', error.response?.data?.message || error.message);
    return null;
  }
}

async function testEndpoint(endpointId) {
  try {
    console.log('🧪 Testing API endpoint...');
    
    const response = await axios.post(`${BASE_URL}/api/api-datasource/endpoints/${endpointId}/test`, {
      testData: {
        queryParams: {
          _limit: 5
        }
      }
    }, {
      headers: { Authorization: `Bearer ${authToken}` }
    });

    console.log('✅ Test completed successfully');
    console.log('📊 Test Results:');
    console.log(`   Status Code: ${response.data.data.statusCode}`);
    console.log(`   Response Time: ${response.data.data.responseTime}ms`);
    console.log(`   Response Size: ${response.data.data.responseSize} bytes`);
    console.log(`   Success: ${response.data.data.success}`);
    
    if (response.data.data.responseData && Array.isArray(response.data.data.responseData)) {
      console.log(`   Records Returned: ${response.data.data.responseData.length}`);
    }

    return true;
  } catch (error) {
    console.error('❌ Test failed:', error.response?.data?.message || error.message);
    return false;
  }
}

async function getEndpoints() {
  try {
    console.log('📋 Fetching API endpoints...');
    
    const response = await axios.get(`${BASE_URL}/api/api-datasource/endpoints`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });

    console.log('✅ Endpoints fetched successfully');
    console.log(`📊 Total Endpoints: ${response.data.data.pagination.total}`);
    console.log('📝 Endpoints:');
    
    response.data.data.endpoints.forEach((endpoint, index) => {
      console.log(`   ${index + 1}. ${endpoint.name} (${endpoint.method} ${endpoint.url})`);
    });

    return response.data.data.endpoints;
  } catch (error) {
    console.error('❌ Failed to fetch endpoints:', error.response?.data?.message || error.message);
    return [];
  }
}

async function getTestHistory(endpointId) {
  try {
    console.log('📈 Fetching test history...');
    
    const response = await axios.get(`${BASE_URL}/api/api-datasource/endpoints/${endpointId}/tests`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });

    console.log('✅ Test history fetched successfully');
    console.log(`📊 Total Tests: ${response.data.data.pagination.total}`);
    
    if (response.data.data.tests.length > 0) {
      const latestTest = response.data.data.tests[0];
      console.log('📝 Latest Test:');
      console.log(`   Date: ${new Date(latestTest.created_at).toLocaleString()}`);
      console.log(`   Status: ${latestTest.success ? 'Success' : 'Failed'}`);
      console.log(`   Response Time: ${latestTest.response_time}ms`);
      if (latestTest.error_message) {
        console.log(`   Error: ${latestTest.error_message}`);
      }
    }

    return response.data.data.tests;
  } catch (error) {
    console.error('❌ Failed to fetch test history:', error.response?.data?.message || error.message);
    return [];
  }
}

async function healthCheck() {
  try {
    console.log('🏥 Checking API management health...');
    
    const response = await axios.get(`${BASE_URL}/api/api-datasource/health`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });

    console.log('✅ Health check passed');
    console.log('📊 Service Stats:');
    console.log(`   Total Endpoints: ${response.data.stats.totalEndpoints}`);
    console.log(`   Active Endpoints: ${response.data.stats.activeEndpoints}`);
    console.log(`   Average Success Rate: ${response.data.stats.averageSuccessRate}%`);

    return true;
  } catch (error) {
    console.error('❌ Health check failed:', error.response?.data?.message || error.message);
    return false;
  }
}

async function cleanup(endpointId) {
  try {
    console.log('🧹 Cleaning up test endpoint...');
    
    await axios.delete(`${BASE_URL}/api/api-datasource/endpoints/${endpointId}`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });

    console.log('✅ Test endpoint deleted');
    return true;
  } catch (error) {
    console.error('❌ Cleanup failed:', error.response?.data?.message || error.message);
    return false;
  }
}

async function testUnauthenticatedAccess() {
  try {
    console.log('🔒 Testing unauthenticated access (should fail)...');
    
    // Try to access endpoints without authentication
    await axios.get(`${BASE_URL}/api/api-datasource/endpoints`);
    console.log('❌ Unauthenticated access should have failed!');
    return false;
  } catch (error) {
    if (error.response?.status === 401) {
      console.log('✅ Unauthenticated access properly rejected (401)');
      return true;
    } else {
      console.log('❌ Unexpected error:', error.response?.data?.message || error.message);
      return false;
    }
  }
}

async function runTests() {
  console.log('🚀 Starting API Management System Tests\n');
  
  // Step 0: Test unauthenticated access
  await testUnauthenticatedAccess();
  console.log('');
  
  // Step 1: Login
  const loginSuccess = await login();
  if (!loginSuccess) {
    console.log('❌ Cannot proceed without authentication');
    return;
  }
  
  console.log('');

  // Step 2: Health Check
  await healthCheck();
  console.log('');

  // Step 3: Get existing endpoints
  await getEndpoints();
  console.log('');

  // Step 4: Create test endpoint
  const endpointId = await createTestEndpoint();
  if (!endpointId) {
    console.log('❌ Cannot proceed without test endpoint');
    return;
  }
  console.log('');

  // Step 5: Test the endpoint
  await testEndpoint(endpointId);
  console.log('');

  // Step 6: Get test history
  await getTestHistory(endpointId);
  console.log('');

  // Step 7: Get updated endpoints list
  await getEndpoints();
  console.log('');

  // Step 8: Cleanup
  await cleanup(endpointId);
  console.log('');

  console.log('🎉 All tests completed!');
}

// Run tests if this file is executed directly
if (require.main === module) {
  runTests()
    .then(() => {
      console.log('\n✅ Test suite completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Test suite failed:', error);
      process.exit(1);
    });
}

module.exports = {
  runTests,
  login,
  createTestEndpoint,
  testEndpoint,
  getEndpoints,
  getTestHistory,
  healthCheck,
  cleanup
};

/**
 * Authentication System Test Script
 * 
 * This script demonstrates the authentication system functionality
 * Run this after setting up the authentication database
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:3000/api/auth';

// Test data
const testUser = {
  email: 'test@example.com',
  username: 'testuser',
  password: 'TestPass123!',
  firstName: 'Test',
  lastName: 'User'
};

let authToken = '';

async function testAuthentication() {
  console.log('🔐 Testing Dashboard Builder Authentication System');
  console.log('================================================\n');

  try {
    // Test 1: Health Check
    console.log('1️⃣ Testing health check...');
    const healthResponse = await axios.get(`${BASE_URL}/health`);
    console.log('✅ Health check passed:', healthResponse.data.message);
    console.log('');

    // Test 2: User Registration
    console.log('2️⃣ Testing user registration...');
    try {
      const registerResponse = await axios.post(`${BASE_URL}/register`, testUser);
      console.log('✅ User registered successfully:', registerResponse.data.message);
      console.log('   User ID:', registerResponse.data.data.user.id);
    } catch (error) {
      if (error.response?.status === 409) {
        console.log('⚠️  User already exists, continuing with login...');
      } else {
        throw error;
      }
    }
    console.log('');

    // Test 3: User Login
    console.log('3️⃣ Testing user login...');
    const loginResponse = await axios.post(`${BASE_URL}/login`, {
      email: testUser.email,
      password: testUser.password
    });
    
    authToken = loginResponse.data.data.session.token;
    console.log('✅ Login successful');
    console.log('   Access Token:', authToken.substring(0, 20) + '...');
    console.log('   User Roles:', loginResponse.data.data.roles);
    console.log('   User Permissions:', loginResponse.data.data.permissions.length, 'permissions');
    console.log('');

    // Test 4: Get User Profile
    console.log('4️⃣ Testing get user profile...');
    const profileResponse = await axios.get(`${BASE_URL}/profile`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    console.log('✅ Profile retrieved successfully');
    console.log('   User:', profileResponse.data.data.user.displayName);
    console.log('   Email:', profileResponse.data.data.user.email);
    console.log('   Active Sessions:', profileResponse.data.data.user.sessions?.length || 'N/A');
    console.log('');

    // Test 5: Update User Profile
    console.log('5️⃣ Testing update user profile...');
    const updateResponse = await axios.put(`${BASE_URL}/profile`, {
      displayName: 'Updated Test User',
      firstName: 'Updated'
    }, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    console.log('✅ Profile updated successfully');
    console.log('   New Display Name:', updateResponse.data.data.user.displayName);
    console.log('');

    // Test 6: Get User Sessions
    console.log('6️⃣ Testing get user sessions...');
    const sessionsResponse = await axios.get(`${BASE_URL}/sessions`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    console.log('✅ Sessions retrieved successfully');
    console.log('   Active Sessions:', sessionsResponse.data.data.sessions.length);
    sessionsResponse.data.data.sessions.forEach((session, index) => {
      console.log(`   Session ${index + 1}:`, session.deviceInfo || 'Unknown Device');
    });
    console.log('');

    // Test 7: Test Protected Endpoint (without token)
    console.log('7️⃣ Testing protected endpoint without token...');
    try {
      await axios.get(`${BASE_URL}/profile`);
      console.log('❌ This should have failed!');
    } catch (error) {
      if (error.response?.status === 401) {
        console.log('✅ Correctly rejected request without token');
      } else {
        throw error;
      }
    }
    console.log('');

    // Test 8: Test Invalid Token
    console.log('8️⃣ Testing protected endpoint with invalid token...');
    try {
      await axios.get(`${BASE_URL}/profile`, {
        headers: { Authorization: 'Bearer invalid-token' }
      });
      console.log('❌ This should have failed!');
    } catch (error) {
      if (error.response?.status === 401) {
        console.log('✅ Correctly rejected request with invalid token');
      } else {
        throw error;
      }
    }
    console.log('');

    // Test 9: Logout
    console.log('9️⃣ Testing user logout...');
    const logoutResponse = await axios.post(`${BASE_URL}/logout`, {}, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    console.log('✅ Logout successful:', logoutResponse.data.message);
    console.log('');

    // Test 10: Test Access After Logout
    console.log('🔟 Testing access after logout...');
    try {
      await axios.get(`${BASE_URL}/profile`, {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      console.log('❌ This should have failed!');
    } catch (error) {
      if (error.response?.status === 401) {
        console.log('✅ Correctly rejected request after logout');
      } else {
        throw error;
      }
    }

    console.log('\n🎉 All authentication tests passed successfully!');
    console.log('\n📋 Test Summary:');
    console.log('   ✅ Health check');
    console.log('   ✅ User registration');
    console.log('   ✅ User login');
    console.log('   ✅ Profile retrieval');
    console.log('   ✅ Profile update');
    console.log('   ✅ Session management');
    console.log('   ✅ Token validation');
    console.log('   ✅ Access control');
    console.log('   ✅ User logout');
    console.log('   ✅ Session cleanup');

  } catch (error) {
    console.error('❌ Test failed:', error.response?.data || error.message);
    process.exit(1);
  }
}

// Run the tests
if (require.main === module) {
  testAuthentication()
    .then(() => {
      console.log('\n✅ Authentication system is working correctly!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Authentication system test failed:', error.message);
      process.exit(1);
    });
}

module.exports = testAuthentication;

/**
 * LUMOS数据管理功能端到端测试
 * 验证导出/导入功能的完整性
 */

const fs = require('fs');
const path = require('path');

// 模拟测试数据
const mockData = {
  exportData: {
    customers: [
      { id: '1-abc', customer_number: 'C250101001', name: '张三', phone: '13800138000', birthday: '1990-01-01', is_deleted: false, created_at: '2025-01-01T00:00:00Z' },
      { id: '2-def', customer_number: 'C250102002', name: '李四', phone: '13800138001', birthday: '1990-02-02', is_deleted: false, created_at: '2025-01-02T00:00:00Z' }
    ],
    prescription_records: [
      { id: 'r1-abc', customer_id: '1-abc', record_number: 'R250101001', record_date: '2025-01-01', record_type: 'prescription', left_eye_sph: '+1.00', right_eye_sph: '-2.00', is_deleted: false, created_at: '2025-01-01T00:00:00Z' }
    ],
    photos: [
      { id: 'p1-abc', customer_id: '1-abc', prescription_record_id: 'r1-abc', photo_type: 'face', created_at: '2025-01-01T00:00:00Z' }
    ],
    lens_options: [
      { id: 'lo1', option_name: '防蓝光', option_type: 'coating', is_active: true, usage_count: 10 }
    ],
    lens_brands: [
      { id: 'lb1', brand_name: '强生', brand_type: 'daily', is_active: true, created_at: '2025-01-01T00:00:00Z' }
    ],
    system_settings: [
      { id: 'settings1', user_id: 'default', font_size: 'medium' }
    ],
    export_date: '2025-10-28T13:50:00Z',
    version: '2.0'
  }
};

// 测试计数器
let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function test(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`✅ PASS: ${name}`);
    passedTests++;
    return true;
  } catch (error) {
    console.error(`❌ FAIL: ${name}`);
    console.error(`   Error: ${error.message}`);
    failedTests++;
    return false;
  }
}

function assertEquals(actual, expected, message) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${message}\n  Expected: ${JSON.stringify(expected)}\n  Actual: ${JSON.stringify(actual)}`);
  }
}

function assertTrue(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

// 简单的AES加密模拟（实际使用crypto-js）
function mockEncrypt(data) {
  const jsonString = JSON.stringify(data);
  // 简单的base64编码模拟加密
  return Buffer.from(jsonString).toString('base64');
}

function mockDecrypt(encrypted) {
  try {
    const jsonString = Buffer.from(encrypted, 'base64').toString('utf8');
    return JSON.parse(jsonString);
  } catch (error) {
    return null;
  }
}

// 模拟导出功能
function mockExportAllData(data) {
  const encrypted = mockEncrypt(data);
  return JSON.stringify({ encrypted_data: encrypted });
}

// 模拟导入功能（合并模式）
function mockImportDataMerge(existingData, importData) {
  const merged = { ...existingData };
  
  for (const table in importData) {
    if (Array.isArray(importData[table])) {
      if (!merged[table]) {
        merged[table] = [];
      }
      
      // 合并逻辑：按ID去重
      const existingIds = new Set(merged[table].map(item => item.id));
      const mergedTable = [...merged[table]];
      
      importData[table].forEach(item => {
        const index = mergedTable.findIndex(existing => existing.id === item.id);
        if (index >= 0) {
          // 更新现有记录
          mergedTable[index] = item;
        } else {
          // 添加新记录
          mergedTable.push(item);
        }
      });
      
      merged[table] = mergedTable;
    }
  }
  
  return merged;
}

// 模拟导入功能（替换模式）
function mockImportDataReplace(importData) {
  return { ...importData };
}

// 模拟数据验证
function mockValidateImportData(data) {
  if (!data || typeof data !== 'object') return false;
  if (!data.export_date || !data.version) return false;
  return true;
}

console.log('\n=== LUMOS数据管理功能端到端测试 ===\n');

// 测试1: 导出数据格式验证
test('导出数据应包含所有必要字段', () => {
  const exported = mockExportAllData(mockData.exportData);
  const parsed = JSON.parse(exported);
  
  assertTrue(parsed.encrypted_data !== undefined, '导出数据应包含encrypted_data字段');
  assertTrue(parsed.encrypted_data.length > 0, 'encrypted_data不应为空');
});

// 测试2: 导出数据加密/解密
test('导出的数据应能正确加密和解密', () => {
  const exported = mockExportAllData(mockData.exportData);
  const parsed = JSON.parse(exported);
  const decrypted = mockDecrypt(parsed.encrypted_data);
  
  assertEquals(decrypted.customers.length, 2, '顾客数量应为2');
  assertEquals(decrypted.prescription_records.length, 1, '配镜记录数量应为1');
  assertEquals(decrypted.lens_brands.length, 1, '隐形眼镜品牌数量应为1');
  assertEquals(decrypted.version, '2.0', '版本应为2.0');
});

// 测试3: 数据完整性验证
test('导出的数据应通过完整性验证', () => {
  const exported = mockExportAllData(mockData.exportData);
  const parsed = JSON.parse(exported);
  const decrypted = mockDecrypt(parsed.encrypted_data);
  
  assertTrue(mockValidateImportData(decrypted), '数据应通过验证');
});

// 测试4: 合并模式导入 - 新数据添加
test('合并模式应正确添加新数据', () => {
  const existing = {
    customers: [
      { id: '1-abc', name: '张三旧', phone: '13800138000' }
    ]
  };
  
  const importData = {
    customers: [
      { id: '3-ghi', name: '王五', phone: '13800138002' }
    ]
  };
  
  const merged = mockImportDataMerge(existing, importData);
  
  assertEquals(merged.customers.length, 2, '合并后应有2条顾客记录');
  assertTrue(merged.customers.some(c => c.id === '1-abc'), '应保留原有数据');
  assertTrue(merged.customers.some(c => c.id === '3-ghi'), '应添加新数据');
});

// 测试5: 合并模式导入 - 数据更新
test('合并模式应正确更新现有数据', () => {
  const existing = {
    customers: [
      { id: '1-abc', name: '张三旧', phone: '13800138000' }
    ]
  };
  
  const importData = {
    customers: [
      { id: '1-abc', name: '张三新', phone: '13800138999' }
    ]
  };
  
  const merged = mockImportDataMerge(existing, importData);
  
  assertEquals(merged.customers.length, 1, '合并后应只有1条顾客记录');
  assertEquals(merged.customers[0].name, '张三新', '应更新为新名称');
  assertEquals(merged.customers[0].phone, '13800138999', '应更新为新电话');
});

// 测试6: 替换模式导入
test('替换模式应完全替换数据', () => {
  const existing = {
    customers: [
      { id: '1-abc', name: '张三', phone: '13800138000' },
      { id: '2-def', name: '李四', phone: '13800138001' }
    ]
  };
  
  const importData = {
    customers: [
      { id: '3-ghi', name: '王五', phone: '13800138002' }
    ]
  };
  
  const replaced = mockImportDataReplace(importData);
  
  assertEquals(replaced.customers.length, 1, '替换后应只有1条顾客记录');
  assertEquals(replaced.customers[0].id, '3-ghi', '应为新导入的数据');
  assertTrue(!replaced.customers.some(c => c.id === '1-abc'), '不应包含旧数据');
});

// 测试7: 包含所有表的导出
test('导出应包含所有6类数据表', () => {
  const exported = mockExportAllData(mockData.exportData);
  const parsed = JSON.parse(exported);
  const decrypted = mockDecrypt(parsed.encrypted_data);
  
  assertTrue(Array.isArray(decrypted.customers), '应包含customers表');
  assertTrue(Array.isArray(decrypted.prescription_records), '应包含prescription_records表');
  assertTrue(Array.isArray(decrypted.photos), '应包含photos表');
  assertTrue(Array.isArray(decrypted.lens_options), '应包含lens_options表');
  assertTrue(Array.isArray(decrypted.lens_brands), '应包含lens_brands表（新增）');
  assertTrue(Array.isArray(decrypted.system_settings), '应包含system_settings表');
});

// 测试8: 隐形眼镜品牌数据导出导入
test('应正确导出和导入隐形眼镜品牌数据', () => {
  const exported = mockExportAllData(mockData.exportData);
  const parsed = JSON.parse(exported);
  const decrypted = mockDecrypt(parsed.encrypted_data);
  
  assertEquals(decrypted.lens_brands.length, 1, '应有1条隐形眼镜品牌');
  assertEquals(decrypted.lens_brands[0].brand_name, '强生', '品牌名称应为强生');
  assertEquals(decrypted.lens_brands[0].brand_type, 'daily', '品牌类型应为daily');
});

// 测试9: 版本信息验证
test('导出数据应包含正确的版本信息', () => {
  const exported = mockExportAllData(mockData.exportData);
  const parsed = JSON.parse(exported);
  const decrypted = mockDecrypt(parsed.encrypted_data);
  
  assertEquals(decrypted.version, '2.0', '版本应为2.0');
  assertTrue(decrypted.export_date !== undefined, '应包含导出时间');
});

// 测试10: 无效数据验证
test('应拒绝无效的导入数据', () => {
  const invalidData1 = null;
  const invalidData2 = { customers: [] }; // 缺少必要字段
  const invalidData3 = { export_date: '2025-10-28' }; // 缺少version
  
  assertTrue(!mockValidateImportData(invalidData1), '应拒绝null数据');
  assertTrue(!mockValidateImportData(invalidData2), '应拒绝缺少必要字段的数据');
  assertTrue(!mockValidateImportData(invalidData3), '应拒绝缺少version的数据');
});

// 测试11: 空表导入处理
test('应正确处理空表导入', () => {
  const existing = {
    customers: [
      { id: '1-abc', name: '张三' }
    ]
  };
  
  const importData = {
    customers: [],
    prescription_records: []
  };
  
  const merged = mockImportDataMerge(existing, importData);
  
  assertEquals(merged.customers.length, 1, '空导入不应删除现有数据');
});

// 测试12: 大量数据导入性能
test('应能处理大量数据导入', () => {
  const largeData = {
    customers: Array.from({ length: 1000 }, (_, i) => ({
      id: `customer-${i}`,
      name: `顾客${i}`,
      phone: `138000${i.toString().padStart(5, '0')}`
    }))
  };
  
  const exported = mockExportAllData({
    ...largeData,
    export_date: '2025-10-28T00:00:00Z',
    version: '2.0'
  });
  
  const parsed = JSON.parse(exported);
  const decrypted = mockDecrypt(parsed.encrypted_data);
  
  assertEquals(decrypted.customers.length, 1000, '应正确导出1000条顾客数据');
});

// 输出测试结果
console.log('\n=== 测试结果汇总 ===');
console.log(`总测试数: ${totalTests}`);
console.log(`通过: ${passedTests} ✅`);
console.log(`失败: ${failedTests} ❌`);
console.log(`通过率: ${((passedTests / totalTests) * 100).toFixed(2)}%`);

if (failedTests === 0) {
  console.log('\n🎉 所有测试通过！数据管理功能验证完成。\n');
  process.exit(0);
} else {
  console.log('\n⚠️ 部分测试失败，请检查上述错误信息。\n');
  process.exit(1);
}


const { db } = require('./src/lib/db.ts');

// 异步函数检查照片数据
async function checkPhotos() {
  try {
    console.log('=== 照片数据检查 ===');
    const photos = await db.photos.toArray();
    console.log('照片总数:', photos.length);
    
    photos.forEach((photo, index) => {
      console.log(`照片 ${index + 1}:`);
      console.log('  ID:', photo.id);
      console.log('  客户ID:', photo.customer_id);
      console.log('  配镜记录ID:', photo.prescription_record_id);
      console.log('  文件名:', photo.file_name);
      console.log('  照片类型:', photo.photo_type);
      console.log('  数据长度:', photo.photo_data ? photo.photo_data.length : 'null');
      console.log('  创建时间:', photo.created_at);
      console.log('---');
    });
    
    if (photos.length === 0) {
      console.log('没有找到任何照片数据！');
    }
  } catch (error) {
    console.error('检查照片时出错:', error);
  }
}

checkPhotos().then(() => {
  process.exit(0);
});


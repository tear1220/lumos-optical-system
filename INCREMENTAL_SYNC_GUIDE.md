# LUMOS 增量同步引擎使用指南

## 概述

LUMOS增量同步引擎是一个高性能的数据同步解决方案，专为LUMOS光学系统设计。它提供了实时数据变更跟踪、冲突检测和解决、批量同步处理等功能，确保多个数据库实例之间的数据一致性。

## 核心功能

### 1. 变更日志跟踪
- **自动记录**: 通过数据库触发器自动记录所有INSERT、UPDATE、DELETE操作
- **版本控制**: 记录数据变更的完整历史版本
- **事务跟踪**: 使用事务ID确保操作的一致性

### 2. 数据差异计算
- **智能比较**: 使用哈希算法和深度比较算法计算数据差异
- **字段级别**: 精确到字段级别的变更检测
- **批量处理**: 支持大批量数据的差异计算

### 3. 冲突检测和解决
- **多类型冲突**: 支持删除冲突、数据冲突、版本冲突等
- **智能解决**: 自动应用冲突解决策略（最后写入优先、首次写入优先）
- **手动干预**: 提供手动解决冲突的界面和API

### 4. 批量同步处理
- **分批执行**: 自动分批处理大量变更记录
- **并行处理**: 支持并发执行多个同步任务
- **错误恢复**: 自动重试失败的同步操作

### 5. 同步状态监控
- **实时监控**: 实时监控同步状态和性能指标
- **健康检查**: 定期检查系统各组件的健康状态
- **性能分析**: 提供详细的性能分析和报告

### 6. 错误恢复机制
- **自动重试**: 支持指数退避的自动重试机制
- **故障隔离**: 防止单个失败操作影响整个同步过程
- **恢复日志**: 记录所有恢复操作的详细日志

## 架构设计

```
┌─────────────────────────────────────────────────────────────┐
│                    LUMOS 增量同步引擎                        │
├─────────────────────────────────────────────────────────────┤
│  前端组件层                                                 │
│  ├── SyncManager.tsx         - 同步管理主界面                │
│  ├── ConflictResolver.tsx    - 冲突解决界面                  │
│  ├── SyncStatusMonitor.tsx   - 状态监控界面                 │
│  └── SyncConfig.tsx          - 同步配置界面                 │
├─────────────────────────────────────────────────────────────┤
│  业务逻辑层                                                 │
│  ├── ChangeLogManager        - 变更日志管理                 │
│  ├── DataDiffer              - 数据差异计算                 │
│  ├── ConflictDetector        - 冲突检测                     │
│  ├── BatchSyncProcessor      - 批量同步处理                 │
│  ├── SyncMonitor             - 同步状态监控                 │
│  └── ErrorRecoveryManager    - 错误恢复管理                 │
├─────────────────────────────────────────────────────────────┤
│  数据访问层                                                 │
│  ├── incremental-sync/        - 增量同步Edge Function       │
│  ├── conflict-resolution/     - 冲突解决Edge Function       │
│  └── 增量同步相关数据表         - 数据库表结构               │
└─────────────────────────────────────────────────────────────┘
```

## 数据库表结构

### 核心表

#### change_logs (变更日志表)
```sql
CREATE TABLE change_logs (
    id UUID PRIMARY KEY,
    table_name TEXT NOT NULL,
    record_id UUID NOT NULL,
    operation TEXT NOT NULL, -- INSERT, UPDATE, DELETE
    old_values JSONB,
    new_values JSONB,
    changed_at TIMESTAMP,
    changed_by TEXT,
    reason TEXT,
    status TEXT, -- PENDING, PROCESSING, PROCESSED, FAILED
    checksum TEXT,
    transaction_id UUID
);
```

#### sync_status (同步状态表)
```sql
CREATE TABLE sync_status (
    id UUID PRIMARY KEY,
    table_name TEXT UNIQUE,
    last_sync_time TIMESTAMP,
    pending_changes INTEGER DEFAULT 0,
    conflicts INTEGER DEFAULT 0,
    sync_enabled BOOLEAN DEFAULT TRUE,
    sync_direction TEXT, -- UNIDIRECTIONAL, BIDIRECTIONAL
    conflict_resolution_strategy TEXT -- LAST_WRITE_WINS, FIRST_WRITE_WINS, MANUAL
);
```

#### data_conflicts (数据冲突表)
```sql
CREATE TABLE data_conflicts (
    id UUID PRIMARY KEY,
    table_name TEXT NOT NULL,
    record_id UUID NOT NULL,
    conflict_type TEXT, -- DATA_CONFLICT, DELETION_CONFLICT, VERSION_CONFLICT
    local_values JSONB NOT NULL,
    remote_values JSONB NOT NULL,
    conflict_fields TEXT[],
    resolution_status TEXT, -- PENDING, RESOLVED, IGNORED
    resolution JSONB
);
```

## 使用方法

### 1. 基本配置

```typescript
import { IncrementalSyncEngine, SyncMonitor } from '../utils/incrementalSync'

// 配置表同步
await IncrementalSyncEngine.configureTableSync('customers', {
  sync_enabled: true,
  sync_direction: 'BIDIRECTIONAL',
  conflict_resolution_strategy: 'LAST_WRITE_WINS'
})
```

### 2. 启动增量同步

```typescript
// 启动所有启用同步的表
const result = await IncrementalSyncEngine.startIncrementalSync()

// 启动特定表的同步
const result = await IncrementalSyncEngine.startIncrementalSync(['customers', 'prescription_records'])

// 强制全量同步
const result = await IncrementalSyncEngine.startIncrementalSync([], true)
```

### 3. 监控同步状态

```typescript
// 获取特定表的状态
const status = await SyncMonitor.getSyncStatus('customers')

// 获取所有表的状态
const allStatus = await SyncMonitor.getAllSyncStatus()

// 获取统计信息
const statistics = await SyncMonitor.getSyncStatistics()
```

### 4. 冲突解决

```typescript
import { ConflictDetector } from '../utils/incrementalSync'

// 检测冲突
const conflict = await ConflictDetector.detectConflicts(
  'customers',
  'customer-id-123',
  localRecord,
  remoteRecord
)

// 解决冲突
await ConflictDetector.resolveConflict(
  conflictId,
  'LAST_WRITE_WINS',
  resolvedValues,
  'user-id'
)
```

### 5. 错误恢复

```typescript
import { ErrorRecoveryManager } from '../utils/incrementalSync'

// 重试失败的同步
const result = await ErrorRecoveryManager.retryFailedSyncs(batchId)

// 记录同步错误
await ErrorRecoveryManager.recordSyncError(
  batchId,
  changeId,
  error,
  'NETWORK'
)
```

### 6. 数据清理

```typescript
// 清理30天前的旧数据
const result = await IncrementalSyncEngine.cleanupOldSyncRecords(30)
```

## Edge Functions

### 1. 增量同步函数 (`/incremental-sync`)

**POST** - 处理单个或批量同步请求
```typescript
// 单个同步
const response = await fetch('/functions/v1/incremental-sync', {
  method: 'POST',
  body: JSON.stringify({
    table_name: 'customers',
    operation: 'UPDATE',
    record_id: 'customer-id',
    new_values: { name: '新姓名' }
  })
})

// 批量同步
const response = await fetch('/functions/v1/incremental-sync', {
  method: 'POST',
  body: JSON.stringify({
    requests: [
      { table_name: 'customers', operation: 'INSERT', ... },
      { table_name: 'prescriptions', operation: 'UPDATE', ... }
    ]
  })
})
```

**GET** - 获取同步状态
```typescript
// 获取所有表的状态
const response = await fetch('/functions/v1/incremental-sync')

// 获取特定表的状态
const response = await fetch('/functions/v1/incremental-sync?table=customers')
```

**PUT** - 更新同步配置
```typescript
await fetch('/functions/v1/incremental-sync', {
  method: 'PUT',
  body: JSON.stringify({
    table_name: 'customers',
    sync_enabled: true,
    conflict_resolution_strategy: 'LAST_WRITE_WINS'
  })
})
```

### 2. 冲突解决函数 (`/conflict-resolution`)

**POST** `/resolve-conflict` - 解决单个冲突
```typescript
await fetch('/functions/v1/conflict-resolution/resolve-conflict', {
  method: 'POST',
  body: JSON.stringify({
    conflict_id: 'conflict-id',
    strategy: 'LAST_WRITE_WINS',
    resolved_by: 'user-id'
  })
})
```

**POST** `/auto-resolve` - 自动解决简单冲突
```typescript
await fetch('/functions/v1/conflict-resolution/auto-resolve', {
  method: 'POST',
  body: JSON.stringify({
    table_name: 'customers' // 可选，不传则解决所有表的冲突
  })
})
```

**GET** `/health-check` - 系统健康检查
```typescript
const healthData = await fetch('/functions/v1/conflict-resolution/health-check')
```

## 前端组件使用

### 1. 同步管理界面

```tsx
import { SyncManager } from '../components/SyncManager'

<SyncManager 
  onConfigChange={(enabled) => {
    console.log('配置变更:', enabled)
  }} 
/>
```

### 2. 冲突解决界面

```tsx
import { ConflictResolver } from '../components/ConflictResolver'

<ConflictResolver 
  onConflictsResolved={() => {
    console.log('冲突已解决')
  }} 
/>
```

### 3. 状态监控界面

```tsx
import { SyncStatusMonitor } from '../components/SyncStatusMonitor'

<SyncStatusMonitor refreshInterval={30000} />
```

### 4. 配置界面

```tsx
import { SyncConfig } from '../components/SyncConfig'

<SyncConfig 
  onConfigChange={() => {
    console.log('配置已更新')
  }} 
/>
```

## 高级配置

### 1. 同步策略配置

```typescript
// 自定义同步策略
const strategy = {
  strategy_name: 'custom_strategy',
  strategy_type: 'INCREMENTAL_SYNC',
  table_config: {
    tables: ['customers', 'orders'],
    batch_size: 200,
    interval_seconds: 60
  },
  conflict_rules: {
    resolution: 'MANUAL',
    priority_fields: ['updated_at', 'version']
  },
  priority: 'HIGH'
}
```

### 2. 性能优化配置

```typescript
// 批量大小配置
const batchSize = 500 // 更大的批处理大小
const maxRetries = 5 // 更多的重试次数
const timeoutSeconds = 600 // 更长的超时时间

// 并发控制
const maxConcurrentBatches = 3 // 最大并发批处理数
const maxConcurrentOperations = 10 // 最大并发操作数
```

### 3. 错误处理策略

```typescript
// 网络错误重试策略
const networkRetryStrategy = {
  initialDelay: 1000, // 1秒
  maxDelay: 30000,    // 30秒
  multiplier: 2,      // 指数退避
  maxRetries: 5
}

// 数据库错误处理
const dbRetryStrategy = {
  initialDelay: 500,
  maxDelay: 10000,
  multiplier: 1.5,
  maxRetries: 3
}
```

## 监控和告警

### 1. 关键指标监控

- **同步成功率**: 应保持在95%以上
- **平均延迟**: 应控制在500ms以内
- **冲突率**: 理想情况下应低于5%
- **吞吐量**: 根据硬件和网络条件调整

### 2. 告警配置

```typescript
const alertThresholds = {
  syncSuccessRate: 90,        // 低于90%告警
  averageLatency: 2000,       // 超过2秒告警
  conflictRate: 10,           // 超过10%告警
  errorRate: 5,               // 超过5%告警
  pendingOperations: 1000     // 超过1000个待处理操作告警
}
```

### 3. 日志记录

所有同步操作都会记录详细的日志，包括：

- 操作类型和时间戳
- 涉及的数据表和记录
- 执行结果和耗时
- 错误信息和重试次数
- 冲突检测和解决过程

## 故障排除

### 1. 常见问题

**问题**: 同步延迟过高
**解决方案**: 
- 检查网络连接质量
- 调整批处理大小
- 增加并发连接数
- 优化数据库查询

**问题**: 冲突频繁发生
**解决方案**:
- 调整冲突解决策略
- 使用更精确的时间戳
- 实现乐观锁机制
- 检查时钟同步

**问题**: 内存使用过高
**解决方案**:
- 减少批处理大小
- 及时清理旧数据
- 优化内存使用
- 增加内存配置

### 2. 性能优化

**数据库优化**:
- 为关键字段创建索引
- 定期清理历史数据
- 优化查询语句
- 使用连接池

**网络优化**:
- 使用压缩算法
- 实现连接复用
- 优化数据传输格式
- 实施断点续传

**应用优化**:
- 使用异步处理
- 实现缓存机制
- 优化算法复杂度
- 减少不必要的操作

## 最佳实践

### 1. 配置最佳实践

- 优先启用关键表的同步
- 根据业务重要性设置优先级
- 选择合适的冲突解决策略
- 定期检查和调整配置

### 2. 监控最佳实践

- 持续监控关键指标
- 设置合理的告警阈值
- 定期分析性能数据
- 及时处理异常情况

### 3. 维护最佳实践

- 定期清理旧数据
- 及时更新系统组件
- 备份重要的配置信息
- 定期进行系统健康检查

## 扩展开发

### 1. 自定义冲突解决策略

```typescript
class CustomConflictResolver {
  static async resolve(
    localRecord: any,
    remoteRecord: any,
    context: any
  ): Promise<any> {
    // 自定义解决逻辑
    return mergedRecord
  }
}
```

### 2. 自定义同步策略

```typescript
class CustomSyncStrategy {
  static async execute(requests: SyncRequest[]): Promise<SyncResult> {
    // 自定义同步逻辑
    return result
  }
}
```

### 3. 自定义监控指标

```typescript
class CustomMetricsCollector {
  static async collect(): Promise<Metrics> {
    // 自定义指标收集逻辑
    return metrics
  }
}
```

## 总结

LUMOS增量同步引擎提供了一个完整、可靠的数据同步解决方案。通过合理配置和使用，可以确保多实例数据库之间的数据一致性，同时提供良好的性能和用户体验。

如需技术支持或有任何问题，请参考本文档或联系开发团队。
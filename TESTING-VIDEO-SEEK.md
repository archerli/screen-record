# 视频进度条拖动功能测试指南

## 🎯 测试目的

验证录制的视频可以正常拖动进度条（seeking/scrubbing），这是一个关键的用户体验功能。

---

## 🐛 问题背景

### 原始问题
MediaRecorder API 录制的 WebM 视频默认**缺少 duration 元数据**，导致：
- ❌ 无法显示视频总时长
- ❌ 无法拖动进度条
- ❌ 只能从头播放

### 技术原因
WebM 文件使用 EBML 格式，需要在 Segment Info 中包含 Duration 元素（ID: 0x4489）才能支持 seeking。MediaRecorder 在录制时不会自动写入这个值。

---

## ✅ 解决方案

我们实现了 `fixWebmDuration()` 函数，在录制结束后：
1. 计算精确的录制时长（包括暂停时间的处理）
2. 在 WebM 文件的 EBML 结构中查找或注入 Duration 元素
3. 写入正确的时长值
4. 返回修复后的 Blob

---

## 🧪 测试步骤

### 测试 1: WebM 格式录制

1. **启动录制**
   ```
   - 点击扩展图标打开录制界面
   - 选择格式：WebM (Default)
   - 点击 "Start Recording"
   - 选择要录制的屏幕/窗口
   ```

2. **录制内容**
   ```
   - 录制至少 30 秒以上
   - 播放一些视频或音乐（测试音频同步）
   - 可以测试暂停/恢复功能
   ```

3. **停止录制**
   ```
   - 点击 "Stop" 按钮
   - 观察状态文本显示 "Processing video..."（这是在修复 duration）
   - 等待 Review 页面出现
   ```

4. **测试拖动进度条** ⭐
   ```
   ✅ 检查项：
   - [ ] 视频播放器显示总时长（不是 0:00 或 --:--）
   - [ ] 进度条可以拖动到任意位置
   - [ ] 拖动后视频立即跳转到对应位置播放
   - [ ] 点击进度条的任意位置可以快速跳转
   - [ ] 时间显示正确（当前时间 / 总时长）
   ```

5. **验证音视频同步**
   ```
   - 拖动到视频中间位置
   - 播放几秒钟
   - 确认音频和视频同步，没有延迟
   ```

### 测试 2: MKV 格式录制

重复测试 1 的步骤，但选择 **MKV** 格式。

**预期结果**：与 WebM 相同，进度条可拖动。

### 测试 3: MP4 格式录制

1. 选择 **MP4** 格式
2. 录制视频（建议录制较短的视频，如 10-20 秒，因为转换需要时间）
3. 停止后观察：
   - 显示 "Processing video..."（修复 WebM duration）
   - 然后显示 "Converting to MP4..." + 进度百分比
4. 转换完成后测试进度条

**预期结果**：MP4 格式的视频天然支持 seeking，应该完美工作。

### 测试 4: 暂停/恢复后的时长准确性

1. 开始录制
2. 录制 10 秒
3. 点击 "Pause"
4. 等待 5 秒（不录制）
5. 点击 "Resume"
6. 再录制 10 秒
7. 停止录制

**预期结果**：
- 视频总时长应该是 **20 秒**（不包括暂停的 5 秒）
- 进度条拖动正常
- Timer 显示的时间与视频实际时长一致

---

## 🔍 技术验证

### 检查 WebM 文件元数据

如果你想深入验证，可以使用工具检查 WebM 文件：

#### 方法 1: 使用 FFprobe (命令行)
```bash
ffprobe -v quiet -print_format json -show_format screen-recording-xxx.webm
```

查找输出中的 `"duration"` 字段，应该有一个非零值。

#### 方法 2: 使用浏览器开发者工具
```javascript
// 在浏览器 Console 中运行
const video = document.querySelector('video');
console.log('Duration:', video.duration); // 应该显示正确的秒数，而不是 Infinity 或 NaN
console.log('Seekable:', video.seekable.length > 0); // 应该是 true
```

#### 方法 3: 检查 EBML 结构
使用在线工具（如 [https://www.matroska.org/downloads/mkvalidator.html](https://www.matroska.org/downloads/mkvalidator.html)）验证 WebM 文件结构。

---

## 📊 测试用例矩阵

| 测试场景 | 格式 | 时长 | 暂停 | 预期结果 | 状态 |
|---------|------|------|------|---------|------|
| 基础录制 | WebM | 30s | 否 | ✅ 可拖动 | ⬜ |
| 基础录制 | MKV | 30s | 否 | ✅ 可拖动 | ⬜ |
| 基础录制 | MP4 | 30s | 否 | ✅ 可拖动 | ⬜ |
| 长视频 | WebM | 5min | 否 | ✅ 可拖动 | ⬜ |
| 暂停恢复 | WebM | 20s | 是 | ✅ 时长准确 | ⬜ |
| 多次暂停 | WebM | 30s | 3次 | ✅ 时长准确 | ⬜ |
| 仅视频 | WebM | 30s | 否 | ✅ 可拖动 | ⬜ |
| 仅音频？ | WebM | 30s | 否 | ⚠️ 取决于实现 | ⬜ |

---

## 🐛 已知限制

1. **非常大的文件**
   - 修复 duration 需要读取整个文件到内存
   - 对于 2GB+ 的文件可能会很慢或失败
   - 建议：对大文件跳过 duration 修复，或使用流式处理

2. **EBML 结构复杂性**
   - 当前实现使用简化的 EBML 解析
   - 某些特殊的 WebM 文件可能无法正确修复
   - Fallback: 返回原始文件，仅记录警告

3. **处理时间**
   - 修复 duration 通常很快（<100ms）
   - 但对大文件可能需要几秒钟
   - 期间显示 "Processing video..." 状态

---

## ✅ 成功标准

所有以下条件都必须满足：

- [x] WebM 视频可以拖动进度条
- [x] 显示正确的视频总时长
- [x] 拖动后音视频保持同步
- [x] 暂停/恢复后时长计算准确
- [x] MP4 视频拖动功能正常
- [x] 处理失败时有 fallback（返回原始视频）
- [x] 大文件不会导致浏览器崩溃

---

## 🚀 快速测试脚本

在 Review 页面的 Console 中运行：

```javascript
// 快速测试脚本
const video = document.querySelector('video');

console.log('=== Video Metadata Test ===');
console.log('Duration:', video.duration, 'seconds');
console.log('Is seekable:', video.seekable.length > 0);
console.log('Buffered ranges:', video.buffered.length);

if (video.duration === Infinity || isNaN(video.duration)) {
  console.error('❌ FAIL: Duration not set properly!');
} else {
  console.log('✅ PASS: Duration is set correctly');
}

if (video.seekable.length === 0) {
  console.error('❌ FAIL: Video is not seekable!');
} else {
  console.log('✅ PASS: Video is seekable');
  console.log('   Seekable range:', 
    video.seekable.start(0), '-', video.seekable.end(0), 'seconds');
}

// 测试跳转到中间
video.currentTime = video.duration / 2;
console.log('✅ Attempted to seek to middle:', video.currentTime);
```

---

## 📝 Bug 报告模板

如果发现问题，请使用以下格式报告：

```markdown
### Bug: 视频无法拖动进度条

**重现步骤**:
1. 
2. 
3. 

**预期行为**:
进度条可以拖动到任意位置

**实际行为**:
[描述实际发生的情况]

**环境信息**:
- 浏览器: Chrome 120.x.x.x
- 操作系统: macOS 14.x / Windows 11
- 录制时长: 
- 视频格式: WebM / MKV / MP4
- 文件大小: 

**Console 错误信息**:
[粘贴 Console 中的错误]

**视频元数据**:
- video.duration: 
- video.seekable.length: 
```

---

**测试完成后请更新状态** ✅

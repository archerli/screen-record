# Changelog - Screen Recorder Extension

All notable changes to this project will be documented in this file.

---

## [2.2.0] - 2025-11-24 🔧 Bug Fixes

### 🐛 Fixed - Critical Issues from Code Review

#### Timer 暂停/恢复计算修复 ✅
- ✅ **问题**: 暂停后恢复会重置计时器，无法准确显示录制时长
- ✅ **修复**: 正确累积暂停时间，timer 现在准确显示实际录制时长
- ✅ **实现**: 添加 `pauseStartTime` 变量追踪，修改 `startTimer()` 逻辑

**技术细节**:
```javascript
// pauseRecording 时记录暂停开始时间
pauseStartTime = Date.now();

// resumeRecording 时累加暂停时长
pausedTime += Date.now() - pauseStartTime;

// Timer 计算: 总时间 - 暂停时间
const elapsed = Date.now() - startTime - pausedTime;
```

#### 音频源边界条件处理 ✅
- ✅ **问题**: 即使没有音频源也创建AudioContext，浪费资源
- ✅ **修复**: 只在有音频源时创建AudioContext和GainNode
- ✅ **UI改进**: 禁用不可用的live audio toggle，清晰显示状态

**技术细节**:
```javascript
const hasSystemAudio = displayStream.getAudioTracks().length > 0;
const hasMicAudio = !!micStream;

// 只在有音频时创建 AudioContext
if (hasSystemAudio || hasMicAudio) {
  audioContext = new AudioContext();
  // ...
} else {
  // 录制纯视频
  finalStream = new MediaStream(displayStream.getVideoTracks());
}

// 禁用不可用的 toggle
liveMicToggle.disabled = !hasMicAudio;
liveSysToggle.disabled = !hasSystemAudio;
```

### ⚡ 其他改进

- **状态重置**: 在 `resetToSetup()` 中完整重置所有timer变量
- **错误处理**: 改进 `stopTimer()` 防止重复清理
- **资源优化**: 不再创建不必要的 AudioContext 和 GainNode

### 📝 文档

- 新增 `FIXES-v2.2.0.md` - 详细修复说明
- 更新 `CHANGELOG.md` - 版本记录

---

## [2.1.1] - 2025-11-24 🚨  HOTFIX

### 🐛 Fixed - Critical Bug

#### 视频无法播放问题 (紧急修复)
- ❌ **问题**: v2.1.0 中的 `fixWebmDuration()` 函数可能导致视频文件损坏
- ✅ **修复**: 临时禁用 WebM duration 修复功能
- ✅ **结果**: 视频现在可以正常播放和保存
- ⚠️ **权衡**: 进度条拖动功能暂时不可用（将来通过更稳定的方案重新实现）

**技术细节**:
- `fixWebmDuration()` 现在直接返回原始 blob
- 添加了更完善的错误处理和日志
- 确保所有视频可以正常播放

**受影响用户**:
- 如果您使用了 v2.1.0，请立即升级到 v2.1.1
- 已录制的视频如果无法播放，建议重新录制

**文档**:
- `HOTFIX-v2.1.1.md` - 详细的问题分析和修复说明

---

## [2.1.0] - 2025-11-24 (已撤回)

**⚠️ 警告**: 此版本存在严重bug，请勿使用。请升级到 v2.1.1。

### 🎉 Added (现已回滚)

#### 视频进度条拖动支持 (功能暂时禁用)
- ~~自动 Duration 元数据注入~~ (已禁用)
- ~~EBML 结构处理~~ (已禁用)
- ~~准确时长计算~~ (已禁用)

**问题**: 实现不稳定，导致视频文件可能损坏

---

### 🎉 Added

#### 视频进度条拖动支持 (Critical Fix)
- ✅ **自动 Duration 元数据注入**: 录制的 WebM/MKV 视频现在可以拖动进度条
- ✅ **EBML 结构处理**: 实现了 `fixWebmDuration()` 函数来修复 WebM 文件
- ✅ **准确时长计算**: 考虑了暂停/恢复时间，确保视频时长准确
- ✅ **用户反馈**: 在处理视频时显示 "Processing video..." 状态

**技术实现**:
```javascript
// 修复 WebM duration 元数据
async function fixWebmDuration(blob, duration) {
  // 在 EBML 结构中查找或注入 Duration 元素 (ID: 0x4489)
  // 写入录制时长（毫秒）
  // 返回可 seeking 的视频 blob
}
```

**影响**: 
- 用户现在可以跳转到视频的任意位置
- 视频播放器显示正确的总时长
- 大幅提升用户体验

---

## [2.0.0] - 2025-11-23

### 🎉 Added - Major Feature Release

#### ⏸️ 暂停/恢复录制
- 新增 **Pause** 按钮：录制过程中随时暂停
- 新增 **Resume** 按钮：从暂停处继续录制
- **状态指示**: "Recording..." (红色) / "Paused" (黄色)
- **Timer 同步**: 计时器正确暂停和恢复

#### 🎛️ 实时音频控制
- **Live Microphone Toggle**: 录制中开启/关闭麦克风
- **Live System Audio Toggle**: 录制中开启/关闭系统音频
- **即时生效**: 使用 GainNode 实现零延迟切换
- **视觉反馈**: Toggle 开关实时反映音频状态

#### 💾 MP4 格式支持
- 新增 **MP4** 选项在格式下拉菜单
- **自动转换**: 录制为 WebM，停止后转换为 MP4
- **FFmpeg.wasm**: 浏览器内视频转码（无需服务器）
- **进度提示**: 显示 "Converting to MP4..." 状态
- **自动 Fallback**: 转换失败时自动保存为 WebM

#### 🏗️ 架构改进
- **GainNode 架构**: 替换简单音频混合为可控的 GainNode 系统
- **动态时长追踪**: 记录 startTime 和 pausedTime 用于准确计算
- **改进的音频源管理**: 分离 systemSource/micSource 和 gainNode

### 🔧 Technical Changes

**Audio Architecture**:
```javascript
// 旧版本
const dest = audioContext.createMediaStreamDestination();
sysSource.connect(dest);
micSource.connect(dest);

// 新版本 - 支持实时控制
const systemGain = audioContext.createGain();
const micGain = audioContext.createGain();
systemSource.connect(systemGain).connect(dest);
micSource.connect(micGain).connect(dest);

// 可以动态调整
micGain.gain.value = enabled ? 1 : 0; // Mute/Unmute
```

**Pause/Resume**:
```javascript
function pauseRecording() {
  mediaRecorder.pause(); // Native API
  pauseBtn.hide();
  resumeBtn.show();
  stopTimer();
}

function resumeRecording() {
  mediaRecorder.resume();
  pauseBtn.show();
  resumeBtn.hide();
  startTimer();
}
```

### 📝 Documentation

- ✅ 新增 `FEATURES-v2.md` - 详细功能说明
- ✅ 新增 `CODE-REVIEW.md` - 代码审查和改进建议
- ✅ 更新 `README.md` - 新功能使用指南
- ✅ 更新 `walkthrough.md` - 技术实现细节

---

## [1.0.0] - 2025-11-21

### 🎉 Initial Release

#### ✨ 核心功能
- **Full-Tab Interface**: Snagit 风格的全屏标签页界面
- **Screen Recording**: 录制整个屏幕、窗口或标签页
- **System Audio**: 捕获系统声音
- **Microphone**: 麦克风支持（带回声消除）
- **Audio Mixing**: Web Audio API 混音
- **Multiple Formats**: WebM 和 MKV 格式支持
- **Real-time Timer**: 实时计时器
- **Auto-Stop**: 关闭标签页自动停止录制
- **Video Preview**: 录制后预览
- **Save/Discard**: 保存或放弃录制

#### 🏗️ 架构
- **Manifest V3**: 使用最新的扩展平台
- **Background Service Worker**: 处理扩展图标点击
- **Recorder Tab**: 独立标签页作为录制界面
- **MediaRecorder API**: 视频/音频捕获
- **getDisplayMedia**: 屏幕共享选择器
- **Web Audio API**: 音频处理

#### 🎨 UI Design
- **Modern Gradient**: 紫色渐变背景
- **Card-based Layout**: 卡片式布局
- **Smooth Animations**: 流畅动画效果
- **Premium Feel**: 高端设计感

---

## Upgrade Guide

### 从 v1.0 升级到 v2.0

无需特殊操作，直接替换代码即可。新功能自动可用。

**注意事项**:
- 首次使用 MP4 功能需要网络连接（下载 FFmpeg.wasm）
- FFmpeg 库约 30MB，首次加载可能需要几秒钟
- 建议测试实时音频切换功能，确保符合预期

### 从 v2.0 升级到 v2.1

**关键改进**: 视频现在支持进度条拖动！

**测试步骤**:
1. 录制一个 30 秒以上的视频
2. 选择 WebM 格式
3. 停止后等待 "Processing video..." 完成
4. 在预览页面尝试拖动进度条
5. 验证音视频同步

如果遇到问题，请查看 `TESTING-VIDEO-SEEK.md` 测试指南。

---

## Known Issues

### v2.1.0
- ⚠️ **大文件处理**: 2GB+ 文件的 duration 修复可能很慢
- ⚠️ **MP4 转换**: 长视频转换可能需要较长时间
- ⚠️ **内存使用**: FFmpeg.wasm 需要大量内存

### v2.0.0
- ⚠️ **Timer 暂停计算**: 已在 v2.1.0 修复
- ⚠️ **音频源检查缺失**: 已在 v2.1.0 改进

### v1.0.0
- ⚠️ **视频无法拖动进度条**: 已在 v2.1.0 修复 ✅
- ⚠️ **无暂停功能**: 已在 v2.0.0 添加 ✅
- ⚠️ **无实时音频控制**: 已在 v2.0.0 添加 ✅
- ⚠️ **不支持 MP4**: 已在 v2.0.0 添加 ✅

---

## Roadmap

### v2.2.0 (计划中)
- [ ] 修复 Timer 暂停/恢复计算
- [ ] 添加录制大小/时长限制
- [ ] FFmpeg.wasm 实例缓存
- [ ] MP4 转换进度条
- [ ] 动态麦克风权限请求

### v2.5.0 (考虑中)
- [ ] 键盘快捷键支持
- [ ] 摄像头叠加层
- [ ] 绘图/标注工具
- [ ] 云端上传集成
- [ ] 多语言支持

### v3.0.0 (未来愿景)
- [ ] AI 驱动的自动剪辑
- [ ] 实时字幕生成
- [ ] 视频压缩优化
- [ ] 协作分享功能

---

## Contributing

欢迎提交 Issue 和 Pull Request！

**贡献指南**:
1. Fork 本仓库
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

---

## License

MIT License - 详见 LICENSE 文件

---

**感谢使用 Screen Recorder Extension!** 🎬

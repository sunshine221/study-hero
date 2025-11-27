# 学习英雄小程序样式规范（v1）

## 品牌与配色
- 主色：#FFA500（橙色）
- 辅助色：#FFFACD（浅黄色）、#E6F7FF（淡蓝色）
- 成功：#52c41a（绿色）
- 错误：#f5222d（红色）；错误背景 #FFCDD2
- 文本：主文案 #333、副文案 #666、弱化 #999

## 字体与字号
- 全局字体：-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica Neue, PingFang SC, Hiragino Sans GB, Microsoft YaHei, Arial, sans-serif
- 层级：
  - 标题 32rpx-40rpx
  - 正文 28rpx-32rpx（约16px）
  - 说明 24rpx
- 行高：正文 1.5

## 组件样式
- 容器：左右边距统一 32rpx（约16px）；`.container { padding: 0 32rpx }`
- 卡片：圆角 16rpx（约8px），阴影 0 4rpx 12rpx rgba(0,0,0,0.1)
- 按钮：圆角 12rpx（约6px），主色填充白字，`hover-class: btn-hover`
  - 主按钮：背景 #FFA500；hover 深橙 #E69500；点击轻缩放 scale(0.98)
  - 次按钮：背景 #FFFACD，边框 #FFA500，文字 #FFA500
- 输入框聚焦：边框 #FFA500，光晕 0 0 0 4rpx rgba(255,165,0,0.4)
- 转场动画：统一 0.3s；类 `.fade-in { animation: fadeIn 300ms ease }`
- 加载：进度条 `activeColor: #FFA500`，配文/图标建议使用“🧠”

## 题目与结果
- 题目编号与得分主色标识：#FFA500
- 选项态：
  - 选中：背景 #FFFACD，边框 #FFA500
  - 正确：背景 #f6ffed，边框 #52c41a，徽标绿色
  - 错误：背景 #fff1f0，边框 #f5222d，徽标红色
- 每题之间间距：卡片 `margin-bottom: 32rpx`（约16px）

## 总结区域
- 卡片式，圆角 16rpx，背景 rgba(255,165,0,0.1)
- 正文 32rpx，行高 1.5
- 统计图：饼图（正确：#FFA500，错误：#FFCDD2），中心文字 `✔x ✘y`

## 一致性与交互
- 边距：左右统一 32rpx
- 按钮：统一 hover 深色+轻微缩放
- 输入：统一聚焦橙色高亮
- 进度条：统一橙色 `#FFA500`

## 资源与图标
- 采用表情或轻卡通风格图标（如 🧠、📊、📚、📝、🏆）以增强治愈系氛围。

## 适配与兼容
- 使用 rpx 相对单位保证不同设备下显示一致。
- 避免 CSS 变量，使用类名与色值常量以兼容 WXSS。

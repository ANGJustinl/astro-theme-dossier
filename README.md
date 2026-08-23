# 巨构档案馆 · 案卷版 / astro-theme-dossier

传统博客的骨架——目录、检索、文章页——但每一份档案都是一枚 **CSS 3D 案卷容器**，漂浮在红白黑三色印刷的天空里。**零 WebGL，纯 CSS 3D。**

## 设计立场

前身 [astro-theme-megastruct](https://github.com/ANGJustinl/astro-theme-megastruct) 是一座可以飞行的 WebGL 城市;它学会了"让 3D 惊艳",却没学会"让阅读高效"。本版是那次反思的结论:

> **3D 不是"地方",是"界面机制"。** 深度 = 导航,翻转 = 转场,纸张 = 文档本体。
> 发现、筛选、快速阅读优先于一切视觉奇观。

## 特性

- **传统博客结构**:页头 / 目录 / 标签筛选 / 文字检索 / 文章页 / 上下一篇 / 关于页
- **3D 案卷容器**:卡片与文章纸均有 3D 厚度(叠纸边缘)、悬停抬升、指针微倾(±3.5°)、硬阴影;纯 `preserve-3d` 实现
- **印刷背景场景**:纸色天空、红日圆盘、至上主义墨条、地平线红杠、颗粒 —— 随指针与滚动轻微视差
- **案卷系统**:FILE 编号 / SECTOR 街区编号(A-01 LITERATURE…) / ARCHIVE FILE 元数据表 / 红头带 / "已归档"红章
- **阅读产品力**:秒开文章、顶部阅读进度红条、读到 70% 自动盖"已调阅"章(localStorage)、目录侧卡、键盘全程(`/` 检索、`↑↓` 选卷、`Enter` 开卷、`Esc` 清空、文章内 `←→` 换篇)
- **筛选语言**:检索/筛选时非命中卡片 3D 折叠离场,命中的保持立正
- **渐进增强**:无 JS 时目录与文章完整可读;`prefers-reduced-motion` 全套降级;移动端无悬停自动回退平面卡
- **纯静态**:Astro 5,无任何运行时依赖(three.js 都没有),首屏 JS 仅交互脚本

## 运行

```bash
pnpm install
pnpm dev       # 开发
pnpm build     # 静态构建 → dist/
pnpm preview
```

## 写作

`src/content/blog/*.md`:

```md
---
title: 文章标题
description: 一句话摘要
date: 2026-08-23
tags: [技术, WebGL]
---
正文……
```

首个标签决定街区编号(A/B/C…),编号系统与城市版同源。

## 结构

```
src/
  lib/sectors.ts        街区编号(构建期与目录共用)
  styles/global.css     红白黑印刷设计系统 + 3D 容器 + 背景场景
  scripts/bg.ts         背景视差(指针/滚动)
  scripts/home.ts       卡片微倾/检索/筛选/键盘/已读印章
  scripts/post.ts       进度/微倾/已读标记/换篇
  pages/index.astro     案卷目录
  pages/posts/[slug]    3D 纸张文章页(红头带/元数据表/目录卡/上下篇)
  pages/about.astro
```

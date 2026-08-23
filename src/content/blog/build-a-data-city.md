---
title: 用 Three.js 造一座三渲二之城
description: 把博客的文章列表渲染成一座黄昏侧光下的 toon 城市纸版画:布局算法、硬阴影与套印后期。
date: 2025-06-02
tags: [技术, WebGL]
---

这座博客城市本身,就是它最好的第一篇技术文档。每篇文章是一栋楼,标签是街区,阅读时长决定楼的高度。这篇文章拆解造城的关键步骤。

## 布局:从文章列表到街道

城市生成的输入只有一份 JSON:标题、日期、标签、预计阅读时长。布局算法意外地朴素:

1. 按主标签把文章分组,每个标签是一个"街区"(district);
2. 街区中心均匀分布在以红星广场为圆心的圆环上;
3. 每个街区有一条指向广场的辐射街道,文章楼沿街道两侧交替排开;
4. 不可交互的"填充板楼"补齐街道纵深,撑起城市体量。

朴素有朴素的好处——无论文章是 6 篇还是 60 篇,城市都会自然地"长"出去,而不是崩坏。

## 三渲二:把光照量化成色阶

整座城市只用 `MeshToonMaterial` 配一张三阶梯度贴图。黄昏侧光下,受光面是纸白,背光面被压成重灰——楼体被劈成两半,像印刷的网点分色:

```ts
function makeToonGradient(steps: number[]) {
  const data = new Uint8Array(steps);
  const tex = new THREE.DataTexture(
    data, steps.length, 1, THREE.RedFormat,
  );
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex; // 交给 MeshToonMaterial 的 gradientMap
}
```

两处关键细节:`NearestFilter` 保证色阶边界是硬的,一软就变回普通光照;阴影贴图用 `BasicShadowMap` 而不是 PCF——柔边阴影会把画面拖回"3D 渲染感",锋利的硬影才是招贴画。

## 套印后期:错位的红版

最后的 `ShaderPass` 模拟老式印刷的套印偏移:红色通道整体偏移 1.5 像素,再叠纸张噪点与暗角。三行 GLSL,画面从"渲染"变成"印刷"。同样重要的是不做什么——没有 bloom,没有泛光,构成主义不吃这一套。

## 正文:CSS3D 的取舍

纯 WebGL 文字(troika、SDF)适合标题,但中文长文的字体子集化与排版成本太高。这座城选择了混合方案:**城市是 WebGL,档案面板是 CSS3DRenderer 贴进场景的真实 DOM**。文字清晰、可选中、可滚动,代价是 DOM 无法被 WebGL 逐像素遮挡——好在阅读模式下相机永远停在面板正前方,这个约束被交互设计绕开了。

## 相机调度

一次"调阅档案"的完整时序:

1. 点击楼宇 → raycast 命中;
2. 相机沿缓动曲线飞往楼前,目标点锁定楼层中部;
3. 到位后 CSS3D 面板淡入,`pointer-events` 接管;
4. 返回时反向飞行,城市回到环绕视角。

全程没有页面跳转,一次加载,整座城市都在内存里。这就是静态博客做 3D 的底气:构建期一切已知,运行时只需要表演。

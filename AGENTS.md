---
description: Core 3D Pokémon skill design standards, visual quality guardrails, and repo hygiene for pixel-pet-pocket.
---

# pixel-pet-pocket Project Rules

## 1. 3D 技能设计铁律（Skill VFX & World Interaction Guardrails）

1. **名实相符，严禁懒惰套模板**
   - 必须按具体招式名称与意象设计视觉和交互，禁止按属性或分类一刀切（例如：地系不能全是裂地；结界不能全是圆球；`v_emblem_dive` 仅限 `v_create`；`anvil_slam` 仅限真实锤/棒类招式；`雷击` 必须从天劈落）。
   - 新增或修改招式路由时，核对是否误触发了不相关的地貌或斩痕（如非刀刃类技能不得触发 `slash_gouge`）。

2. **形态克制且立体，禁止廉价几何体与过曝糊白**
   - **禁止**在防护/结界/雾气技能（`status_barrier` 等）中使用 `geos.meteorGeo` 或巨型球体充当护盾。
     - 雾/烟类（`mist` / `haze` / `misty_terrain` / `smokescreen`）→ 贴地横向扁平雾团 + 柔和蒸汽粒子。
     - 极光类（`aurora_veil`）→ 多幅竖向起伏极光帷幕。
     - 墙/盾类（`light_screen` / `reflect` / `protect` 等）→ 扁平直立晶格墙面或六棱晶盾面。
   - **禁止**用高叠加纯白条带糊成一团（须使用带明暗层次的 cel-lit / 对比色材质保证轮廓清晰）。
   - **电系闪电**必须通过 `fractalLightning3D.ts` 生成「主干 → 一级分叉 → 二级细枝」真实分形，并按具体招式配置差异化的 `ElectricArcSpec3D`（粗细、颜色、折角、闪烁频率），禁止所有电系长一个样。

3. **空间形态多元化（不止直线发射）**
   - 设计技能时明确选择 `anchorMode`：
     - `target`：弹道、光束、天降打击；
     - `caster_fixed`：留在释放点的固定场地/雾区/障碍；
     - `caster_follow`：跟随施法角色移动的动态场域或游走粒子电弧（如 `electroweb` / `discharge` / 随身护盾）。

4. **真实 3D 地貌交互与可破坏实体**
   - 优先考虑技能对 3D 世界状态的真实改变：除地形弹坑/断层外，合理利用 3D 积雪、沙丘、泥浆堆积及其元素反应（水+沙→泥、火+泥→蒸汽），以及可碰撞、可击碎的 3D 冰凌/石刺屏障。

5. **视听材质闭环**
   - 物理破碎事件（冰凌、石刺、巨石等）必须触发对应的材质破碎音效（`sound.playShatterSfx('ice' | 'stone', intensity)`），招式动作需匹配差异化的 `audioVariant`。

6. **招式级实体可调参（数量 / 密度 / 大小）**
   - 凡含多个独立 3D 模型实体的招式（矛、陨石、落岩、石刺、冰凌、飞箭、金币、电弧、雾团、光墙等），必须接入 `entityCountMult`、`entityDensityMult`、`entitySizeMult`，并设置安全的 WebGL 数量钳制上限，同时在 `resolveSkillEntityLabelsZh` 中维护贴合招式的中文名词。

## 2. 仓库卫生与验证规范

- **绝不提交**自动生成的 `tsconfig.app.tsbuildinfo` / `tsconfig.node.tsbuildinfo`。
- 推送 `origin/main` 前必须确保相关 Vitest 单元测试与 `npm run build`（`tsc -b && vite build`）全绿。
- 涉及新增几何体/材质的 3D VFX Actor 结束时必须完整 `dispose()`，零内存泄漏。

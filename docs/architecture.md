# 服务架构设计

## 1. 技术选型

- 小程序端：Taro + React + TypeScript
- 服务端：NestJS + Prisma + MariaDB + Redis + JWT
- 部署：FlyOS systemd + 京东云 Nginx/TLS/frp

## 2. 分层架构

### 小程序端

- pages：页面入口与路由编排
- services：按领域拆分 API 调用
- store：登录态和基础资料缓存
- utils：token 存储、请求封装和日期转换

小程序目录保留在当前仓库中，需按服务端基线重新验收接口兼容性。

### 服务端

- modules/auth：微信登录和手机号绑定
- modules/users：用户资料、目标和账号删除申请
- modules/body-records：身体指标和 BMI 计算
- modules/training：训练记录、动作、组次和训练汇总
- modules/dashboard：首页聚合查询
- modules/health：健康检查
- common：Prisma、权限守卫、公共装饰器和 DTO

## 3. 核心领域对象

- User：账号主体，承载微信标识、手机号、角色和状态
- UserProfile：年龄、身高、训练阶段等资料
- UserGoal：减脂、增肌、塑形等阶段目标
- BodyRecord：体重、体脂率、围度等时序数据
- TrainingSession：一次训练主记录
- TrainingExercise：训练内的单个动作
- ExerciseSet：动作下每组重量、次数、RPE 和有氧数据
- DeleteRequest：账号删除申请和处理状态

数据库表使用 snake_case 映射，正式结构通过 server/prisma/migrations 管理。

## 4. 核心接口

### Auth

- POST /auth/wechat/login
- POST /auth/bind-phone
- GET /auth/me

### Users

- GET /users/profile
- PUT /users/profile
- GET /users/goal
- PUT /users/goal
- POST /users/delete-requests
- GET /users/delete-requests

### Body Records

- GET /body-records
- POST /body-records
- GET /body-records/:id
- PATCH /body-records/:id
- DELETE /body-records/:id

### Training

- GET /training/sessions
- POST /training/sessions
- GET /training/sessions/:id
- PATCH /training/sessions/:id
- DELETE /training/sessions/:id

### Dashboard

- GET /dashboard/home
- GET /dashboard/overview

### Health

- GET /api/health

## 5. 部署边界

- FlyOS 业务主机运行 systemd 服务、MariaDB 和 Redis
- Suji 服务监听 FlyOS 的 127.0.0.1:3102
- 京东云通过 frp 端口 13103 转发到 FlyOS:3102
- 京东云保存历史代码和数据库备份，不作为 Suji 业务服务主机
- 生产迁移使用 Prisma migrations，迁移前必须完成数据库备份和目标身份核验

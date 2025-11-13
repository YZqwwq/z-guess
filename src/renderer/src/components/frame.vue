<template>
  <div class="frame-container">
    <header class="frame-header">
      <h1>星际争霸2 卡牌猜测辅助</h1>
      <button class="manage-btn" @click="$router.push('/manage')">管理卡库</button>
    </header>
    
    <main class="frame-main">
      <router-view />
    </main>
  </div>
</template>

<script setup lang="ts">
// 简化的框架组件，无需额外逻辑
</script>

<style scoped>
.frame-container {
  width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #f5f5f5;
}

.frame-header {
  background: #333;
  color: white;
  padding: 15px 20px;
  text-align: center;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.frame-header h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.frame-main {
  flex: 1;
  overflow: auto;
  min-height: 0;
}

.manage-btn {
  background: #4CAF50;
  color: white;
  border: none;
  padding: 8px 12px;
  border-radius: 4px;
  cursor: pointer;
}

.manage-btn:hover {
  background: #45a049;
}
</style>
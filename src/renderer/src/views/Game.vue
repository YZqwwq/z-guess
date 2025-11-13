<template>
  <div class="game-container">
    <h2>游戏模式</h2>
    <div class="game-content">
      <p>游戏功能正在开发中...</p>
      <div class="placeholder">
        <div class="placeholder-card">
          <h3>猜测模式</h3>
          <p>根据卡牌信息猜测卡牌名称</p>
        </div>
        <div class="placeholder-card">
          <h3>练习模式</h3>
          <p>熟悉各种族卡牌数据</p>
        </div>
        <div class="placeholder-card">
          <h3>挑战模式</h3>
          <p>限时挑战你的记忆力</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// 游戏逻辑将在这里实现
</script>

<style scoped>
.game-container {
  padding: 20px;
  max-width: 1200px;
  margin: 0 auto;
}

h2 {
  color: #333;
  margin-bottom: 20px;
  text-align: center;
}

.game-content {
  text-align: center;
}

.game-content p {
  color: #666;
  font-size: 18px;
  margin-bottom: 30px;
}

.placeholder {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 20px;
  margin-top: 30px;
}

.placeholder-card {
  background: #fff;
  border: 2px dashed #ddd;
  border-radius: 12px;
  padding: 30px 20px;
  transition: all 0.3s ease;
}

.placeholder-card:hover {
  border-color: #007bff;
  transform: translateY(-5px);
  box-shadow: 0 8px 25px rgba(0, 123, 255, 0.15);
}

.placeholder-card h3 {
  color: #333;
  margin: 0 0 15px 0;
  font-size: 20px;
}

.placeholder-card p {
  color: #666;
  margin: 0;
  font-size: 14px;
}
</style>
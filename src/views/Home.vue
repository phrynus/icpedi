<template>
  <div class="home">
    <p v-if="!store.isLoggedIn">正在检查登录状态...</p>
    <div v-else>
      <p>✅ 已登录</p>
      <p>PHPSESSID: {{ store.phpSessId }}</p>
      <p>users_id: {{ store.usersId }}</p>
    </div>
    <div v-if="store.msg" class="msg">{{ store.msg }}</div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { useCookieStore } from '../stores/cookie';

const store = useCookieStore();

onMounted(async () => {
  if (!store.isLoggedIn) {
    await store.login('http://demo.com/');
  }
});
</script>

<style lang="scss" scoped>
.home {
  padding: 20px;
}
.msg {
  margin-top: 16px;
  padding: 10px 14px;
  background: #fff3cd;
  color: #856404;
  border: 1px solid #ffc107;
  border-radius: 6px;
}
</style>

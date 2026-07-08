import { createRouter, createWebHashHistory } from 'vue-router';
import Layout from '../views/Layout.vue';

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      component: Layout,
      redirect: '/search',
      children: [
        { path: 'search', name: 'search', component: () => import('../views/Dashboard.vue') },
        { path: 'publish', name: 'publish', component: () => import('../views/Publish.vue') },
      ],
    },
  ],
});

export default router;

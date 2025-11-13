import { createRouter, createWebHashHistory } from 'vue-router'
import Choice from '../components/choice.vue'

const routes = [
  {
    path: '/',
    redirect: '/choice'
  },
  {
    path: '/choice',
    name: 'Choice',
    component: Choice
  },
  {
    path: '/game',
    name: 'Game',
    component: () => import('../views/Game.vue')
  },
  {
    path: '/manage',
    name: 'ManageCards',
    component: () => import('../views/ManageCards.vue')
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

export default router
import { createRouter, createWebHistory } from "vue-router";
import Login from "../components/Authentication/Login.vue";

const router = createRouter({
    history: createWebHistory("/"),
    routes: [
        // New landing pages – PUBLIC
        {
            path: "/",
            name: "HomeLanding",
            component: () => import("../components/Landing/Home.vue"),
            meta: { requiresAuth: false, page: "home" }
        },
        {
            path: "/jsb",
            name: "JSBProject",
            component: () => import("../components/Landing/JSBProject.vue"),
            meta: { requiresAuth: false, page: "jsb" }
        },
        {
            path: "/climate/project/1",
            name: "project1",
            component: () => import("../components/Landing/ProjectPlaceholder.vue"),
            meta: { requiresAuth: false, page: "project" }
        },
        {
            path: "/climate/project/2",
            name: "project2",
            component: () => import("../components/Projects/CP2/ClimatePromiseTwo.vue"),
            meta: { requiresAuth: false, page: "project2" }
        },
        {
            path: "/climate/project/3",
            name: "project3",
            component: () => import("../components/Projects/CP3/ClimatePromiseThree.vue"),
            meta: { requiresAuth: false, page: "project3" }
        },
        {
            path: "/climate/project/4",
            name: "project4",
            component: () => import("../components/Projects/CP4/ClimatePromiseFour.vue"),
            meta: { requiresAuth: false, page: "project4" }
        },
        {
            path: "/foodsecurity/project",
            name: "project-food",
            component: () => import("../components/Projects/FP1/FoodProjectOne.vue"),
            meta: { requiresAuth: false, page: "project" }
        },
        {
            path: "/blog",
            name: "blog",
            component: () => import("../components/Landing/JsbBlogPage.vue"),
            meta: { requiresAuth: false, page: "project" }
        },
        {
            path: "/contactus",
            name: "contactus",
            component: () => import("../components/Landing/ContactUs.vue"),
            meta: { requiresAuth: false, page: "project" }
        },
        {
            path: "/project5",
            name: "Project5",
            component: () => import("../components/Projects/JSB5/JSBFive.vue"),
            alias: ["/jsb5"],
            meta: { requiresAuth: false, page: "project" }
        },

        // keep your existing internal / GIS routes if you still use them
        {
            path: "/tourismsector/asset",
            component: () =>
                import("../components/Template/TourismSector/TourismSectorHome.vue"),
            meta: { requiresAuth: true }
        },
        {
            path: "/data_analysis/tourismsector",
            component: () =>
                import("../components/Template/DataAnalysis/TourismSectorDataAnalysis.vue"),
            meta: { requiresAuth: true }
        },

        // example dynamic route – keep if needed
        {
            path: "/sampel-withid/:id",
            component: () => import("../components/Template/Home.vue"),
            meta: { requiresAuth: true }
        },

        { path: "/login", component: Login, meta: { requiresAuth: false } }
    ]
});

// Auth guard – now respects public landing pages
router.beforeEach((to, from, next) => {
    const requiresAuth = to.matched.some(r => r.meta.requiresAuth);
    const isAuthenticated = localStorage.getItem("user");

    if (requiresAuth && !isAuthenticated) {
        next("/login");
    } else if (!requiresAuth && isAuthenticated && to.path === "/login") {
        next("/");
    } else {
        next();
    }
});

export default router;

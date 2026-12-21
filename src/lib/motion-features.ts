// Анимации, перетаскивание и layout-переходы Motion — отдельный файл,
// который MotionProvider догружает после первого кадра. domMax, а не
// domAnimation: карусель отзывов перетаскивают, а жест drag есть только в нём.
export { domMax as default } from "motion/react";

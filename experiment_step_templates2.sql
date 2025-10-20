/*
 Navicat Premium Dump SQL

 Source Server         : MySQL57
 Source Server Type    : MySQL
 Source Server Version : 80040 (8.0.40)
 Source Host           : localhost:3306
 Source Schema         : mysql

 Target Server Type    : MySQL
 Target Server Version : 80040 (8.0.40)
 File Encoding         : 65001

 Date: 08/10/2025 21:56:21
*/

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------
-- Table structure for experiment_step_templates
-- ----------------------------
DROP TABLE IF EXISTS `experiment_step_templates`;
CREATE TABLE `experiment_step_templates`  (
  `step_template_id` int NOT NULL AUTO_INCREMENT,
  `template_id` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '关联到 experiment_templates 表的ID',
  `seq` int NOT NULL COMMENT '实验步骤序号',
  `title` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '步骤名称',
  `expectTime` int NOT NULL COMMENT '实验步骤合理用时（秒）',
  `maxScore` int NOT NULL COMMENT '实验步骤满分',
  `scoringModel` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '赋分模型',
  `remarks` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '默认备注',
  `ext_data` json NULL COMMENT '默认自定义数据',
  PRIMARY KEY (`step_template_id`) USING BTREE,
  INDEX `template_id`(`template_id` ASC) USING BTREE,
  CONSTRAINT `experiment_step_templates_ibfk_1` FOREIGN KEY (`template_id`) REFERENCES `experiment_templates` (`template_id`) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE = InnoDB AUTO_INCREMENT = 21 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of experiment_step_templates
-- ----------------------------
INSERT INTO `experiment_step_templates` VALUES (1, 'BDS_V1', 1, '学习北斗及其他卫星导航系统基本概念', 600, 15, '正确选择知识点中的题目，答对一题+1分，答错+0分；', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (2, 'BDS_V1', 2, '学习卫星导航系统基本概念', 600, 9, '答对加1分，答错加0分', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (3, 'BDS_V1', 3, '开展开普勒轨道参数设置', 600, 11, '以三维形式展示轨道效果。 完成轨道设计+11分', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (4, 'BDS_V1', 4, '开展坐标系转换计算', 480, 3, '完成BLH、XYZ和ECEF坐标系转换的计算', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (5, 'BDS_V1', 5, '开展三球定位计算', 480, 3, '利用卫星测距方程和钟差的定位方程进行定位计算', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (6, 'BDS_V1', 6, '开展星历参考时刻到当前时刻的时间计算', 180, 3, '根据答题情况在第16步统一赋分', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (7, 'BDS_V1', 7, '开展卫星运行的平均角速度计算', 180, 3, '根据答题情况在第16步统一赋分', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (8, 'BDS_V1', 8, '开展卫星信号发射时刻的平近点角计算', 180, 3, '根据答题情况在第16步统一赋分', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (9, 'BDS_V1', 9, '开展当前时刻的偏近点角计算', 180, 3, '根据答题情况在第16步统一赋分', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (10, 'BDS_V1', 10, '开展当前时刻的真近点角计算', 180, 3, '根据答题情况在第16步统一赋分', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (11, 'BDS_V1', 11, '开展当前时刻的升交角距计算', 180, 3, '根据答题情况在第16步统一赋分', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (12, 'BDS_V1', 12, '开展摄动修正项计算', 180, 3, '根据答题情况在第16步统一赋分', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (13, 'BDS_V1', 13, '开展摄动修正后的升交角距等参数计算', 180, 3, '根据答题情况在第16步统一赋分', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (14, 'BDS_V1', 14, '开展卫星在轨道平面的位置计算', 180, 3, '根据答题情况在第16步统一赋分', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (15, 'BDS_V1', 15, '开展当前时刻的升交点经度计算', 180, 3, '根据答题情况在第16步统一赋分', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (16, 'BDS_V1', 16, '开展卫星在地心地固坐标系下的坐标计算', 180, 3, '根据答题情况在第16步统一赋分', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (17, 'BDS_V1', 17, '开展系统误差计算', 720, 10, '开展卫星系统误差、传播误差和终端误差的计算', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (18, 'BDS_V1', 18, '根据星座布局，自主设置各轨道面轨道参数', 600, 5, '系统根据提交星座结果进行综合评估给出星座设计评估效能，根据效能等级进行打分', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (19, 'BDS_V1', 19, '完成成绩分布及记录', 840, 5, '系统根据提交星座结果进行综合评估给出星座设计评估效能，根据效能等级进行打分', '无备注', NULL);
INSERT INTO `experiment_step_templates` VALUES (20, 'BDS_V1', 20, '完成导航定位结果分析', 300, 5, '系统根据提交星座结果进行综合评估给出星座设计评估效能，根据效能等级进行打分', '无备注', NULL);

SET FOREIGN_KEY_CHECKS = 1;

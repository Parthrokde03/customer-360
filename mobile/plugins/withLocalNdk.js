const {withProjectBuildGradle}=require('expo/config-plugins');
module.exports=(config)=>withProjectBuildGradle(config,(result)=>{
 const marker='// Customer 360 local Android toolchain';
 if(!result.modResults.contents.includes(marker))result.modResults.contents=result.modResults.contents.replace('apply plugin: "expo-root-project"',`${marker}\next.ndkVersion = "28.2.13676358"\nsubprojects { p ->\n  ["com.android.library", "com.android.application"].each { pluginName ->\n    p.plugins.withId(pluginName) {\n      def localCache = System.getenv("CUSTOMER360_NATIVE_CACHE")\n      if (localCache) p.android.externalNativeBuild.cmake.buildStagingDirectory = new File(localCache, p.name)\n      p.android.defaultConfig.externalNativeBuild.cmake.arguments("-DCMAKE_OBJECT_PATH_MAX=240")\n    }\n  }\n}\napply plugin: "expo-root-project"`);
 return result;
});

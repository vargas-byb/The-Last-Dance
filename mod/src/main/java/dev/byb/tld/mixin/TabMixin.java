package dev.byb.tld.mixin;

import dev.byb.tld.TheLastDance;
import net.minecraft.client.gui.components.PlayerTabOverlay;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.network.chat.Component;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(PlayerTabOverlay.class)
public class TabMixin {
    @Inject(method = "getNameForDisplay", at = @At("RETURN"), cancellable = true)
    private void tld$logo(PlayerInfo info, CallbackInfoReturnable<Component> cir) {
        cir.setReturnValue(TheLastDance.comLogo(info.getProfile().name(), cir.getReturnValue()));
    }
}

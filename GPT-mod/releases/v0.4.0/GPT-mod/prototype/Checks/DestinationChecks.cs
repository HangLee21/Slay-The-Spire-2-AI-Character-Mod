using System.Reflection;
using HarmonyLib;
using static MegaCrit.Sts2.Core.Entities.Cards.CardPilePosition;

internal static partial class Program
{
    private static async Task DestinationMatrix()
    {
        var patch=typeof(DrawDestination).CustomAttributes.Single(attr=>attr.AttributeType==typeof(HarmonyPatch));
        var data=patch.ConstructorArguments;
        Eq((Type)data[0].Value!,typeof(CardPileCmd),"只观察换堆命令");
        Eq((string)data[1].Value!,nameof(CardPileCmd.Add),"只观察 Add");
        var args=((IEnumerable<CustomAttributeTypedArgument>)data[2].Value!).Select(arg=>(Type)arg.Value!).ToArray();
        Seq(args,typeof(IEnumerable<CardModel>),typeof(CardPile),typeof(CardPilePosition),typeof(AbstractModel),typeof(bool),typeof(bool));
        var add=typeof(CardPileCmd).GetMethod(nameof(CardPileCmd.Add),args)!;
        Seq(add.GetParameters().Skip(1).Take(2).Select(arg=>arg.Name),"newPile","position");
        const BindingFlags flags=BindingFlags.NonPublic|BindingFlags.Static;
        var begin=typeof(DrawDestination).GetMethods(flags).Single(m=>m.IsDefined(typeof(HarmonyPrefix)));
        var end=typeof(DrawDestination).GetMethods(flags).Single(m=>m.IsDefined(typeof(HarmonyFinalizer)));
        Eq(begin.ReturnType,typeof(void),"观察者不能跳过原方法");
        Seq(begin.GetParameters().Select(p=>p.Name),"newPile","position","__state");
        Is(begin.GetParameters().All(p=>!p.ParameterType.IsByRef || p is {Name:"__state", IsOut:true}),"不修改任何原始参数");
        Eq(end.ReturnType,typeof(void),"清理不改写异常");
        Eq(end.GetParameters().Single().Name,"__state","清理不接触返回任务或异常");

        foreach (bool asyncCall in new[]{false,true})
        foreach (bool empty in new[]{false,true})
        foreach (var position in new[]{Top,Bottom,CardPilePosition.Random})
        foreach (bool randomTop in position==CardPilePosition.Random?new[]{false,true}:new[]{false})
        {
            _case=$"位置 {position} 异步={asyncCall} 空堆={empty} 随机首张={randomTop}";
            var d=new Desk { ForceAsync=asyncCall, RandomTop=randomTop };
            var l=d.P.Give<L06>();
            await d.Start();
            if (!empty) d.Deck(2);
            var card=d.P.Card<C01>(PileType.Discard);
            int scans=0;
            IEnumerable<CardModel> SinglePass()
            {
                if (++scans>1) throw new InvalidOperationException("原始卡牌被额外枚举");
                yield return card;
            }
            d.BeforePileNotice=async moved=>{
                Eq(moved,card,"单次遍历保持实例");
                Eq(DrawDestination.RequestedTop(d.S.DrawPile),position==Top,"命令内写明的落点");
                if (asyncCall) await Task.Yield();
                Eq(DrawDestination.RequestedTop(d.S.DrawPile),position==Top,"通知前后上下文一致");
            };
            var result=await CardPileCmd.Add(SinglePass(),d.S.DrawPile,position);
            Eq(scans,1,"原始输入只枚举一次");
            Is(result.Single() is {success:true, targetPile:PileType.Draw},"原方法返回的结果");
            Eq(result[0].cardAdded,card,"返回原牌");
            Eq(d.S.DrawPile.Cards[0]==card,empty || position==Top || randomTop,"不改变原始放置顺序");
            Eq(l.Flashes,position==Top?1:0,"随机和牌底即使刚好到顶也无奖励");
            Eq(d.S.Energy,position==Top?4:3,"只为明确置顶回费");
            Is(!DrawDestination.RequestedTop(d.S.DrawPile),"调用者无残留");
            if (position!=Top)
            {
                d.BeforePileNotice=null;
                await CardPileCmd.Add(d.P.Card<C01>(PileType.Discard),PileType.Draw,Top);
                Eq(l.Flashes,1,"无效置顶不占用首次");
            }
        }

        var x=new Desk();
        await x.Start();
        var relic=x.P.Give<L06>();
        var raw=x.P.Card<C01>(PileType.Draw);
        await x.H.AfterCardChangedPiles(raw,PileType.Discard,null);
        Eq(relic.Flashes,0,"单凭通知和牌顶位置不猜置顶");
        await CardPileCmd.Add([x.P.Card<B02>(PileType.Discard)],x.S.DrawPile,Top,relic);
        Eq(relic.Flashes,0,"复制来源依旧过滤");
        x.BeforePileNotice=_=>{
            // 同位置先发生了另一次调整，此时原牌已经不是牌顶。
            var displacedBy=x.P.Card<B01>();
            CardPile.Put(displacedBy,x.S.DrawPile,top:true);
            return Task.CompletedTask;
        };
        await CardPileCmd.Add(x.P.Card<B02>(PileType.Discard),PileType.Draw,Top);
        Eq(relic.Flashes,0,"写明置顶但通知时已不在顶");
        x.BeforePileNotice=null;
        await CardPileCmd.Add(x.P.Card<B02>(PileType.Discard),PileType.Hand,Bottom);
        Eq(relic.Flashes,1,"直接回手不要求抽堆置顶");
    }

    private static async Task DestinationReentry()
    {
        foreach (bool asyncCall in new[]{false,true})
        {
            var d=new Desk(friends:1){ForceAsync=asyncCall};
            await d.Start();
            var l=d.P.Give<L06>();
            var b=d.Players[1];
            var other=b.Give<L06>();
            var outside=d.P.Card<C01>(PileType.Discard);
            var inner=d.P.Card<C16>(PileType.Discard);
            var differentOwner=b.Card<B01>(PileType.Draw);
            d.BeforePileNotice=async moved=>{
                if (moved==inner)
                {
                    Is(!DrawDestination.RequestedTop(d.S.DrawPile),"同堆底部插入遮蔽外层置顶");
                    return;
                }
                if (moved!=outside) return;
                Is(DrawDestination.RequestedTop(d.S.DrawPile),"外层请求置顶");
                Is(!DrawDestination.RequestedTop(b.State.DrawPile),"其他玩家抽堆不匹配");
                await d.H.AfterCardChangedPiles(differentOwner,PileType.Discard,null);
                Eq(other.Flashes,0,"其他玩家裸通知不能借用外层位置");
                await CardPileCmd.Add(inner,PileType.Draw,Bottom);
                Is(DrawDestination.RequestedTop(d.S.DrawPile),"内层底部插入后恢复置顶");
                await Bridge.InvokeAdd(d.S.DiscardPile,Top,async ()=>{
                    Is(!DrawDestination.RequestedTop(d.S.DrawPile),"非抽堆命令也遮蔽外层");
                    if (asyncCall) await Task.Yield();
                    Is(!DrawDestination.RequestedTop(d.S.DiscardPile),"弃堆顶不属于抽堆顶");
                });
                Is(DrawDestination.RequestedTop(d.S.DrawPile),"非抽堆动作完成后恢复");
                await CardPileCmd.Add(b.Card<B02>(PileType.Discard),PileType.Draw,Top);
                Eq(other.Flashes,1,"另一个玩家自己的置顶独立生效");
                Is(DrawDestination.RequestedTop(d.S.DrawPile) && !DrawDestination.RequestedTop(b.State.DrawPile),
                    "跨玩家嵌套后回到自身抽堆");
            };
            await CardPileCmd.Add(outside,PileType.Draw,Top);
            Eq(l.Flashes,1,"真实外层置顶仍可触发");
            Seq(d.S.DrawPile.Cards,outside,inner);
            Is(!DrawDestination.RequestedTop(d.S.DrawPile),"离开最外层无残留");
        }

        var scope=new Desk(friends:1);
        await scope.Start();
        var a=scope.P;
        var b2=scope.Players[1];
        a.Give<L06>();
        b2.Give<L06>();
        var goA=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var goB=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        async Task Delay(CardModel moved) => await (moved.Owner==a?goA.Task:goB.Task).ConfigureAwait(false);
        scope.BeforePileNotice=Delay;
        var first=CardPileCmd.Add([a.Card<B01>(PileType.Discard)],a.State.DrawPile,Top);
        Is(!first.IsCompleted && !DrawDestination.RequestedTop(a.State.DrawPile),"未完成 Task 已把调用者还原");
        var second=CardPileCmd.Add([b2.Card<B01>(PileType.Discard)],b2.State.DrawPile,Top);
        Is(!second.IsCompleted && !DrawDestination.RequestedTop(b2.State.DrawPile),"另一并行调用无泄漏");
        // 先恢复先进入的任务，特意不按栈顶顺序返回。
        goA.SetResult();
        await first;
        Eq(a.State.Energy,4,"先完成玩家按自己上下文回费");
        Eq(b2.State.Energy,3,"尚在等待的玩家未动");
        goB.SetResult();
        await second;
        Eq(b2.State.Energy,4,"后完成玩家按自己上下文回费");
        Is(!DrawDestination.RequestedTop(a.State.DrawPile) && !DrawDestination.RequestedTop(b2.State.DrawPile),
            "两条任务完成后无泄漏");
    }

    private static async Task DestinationFailures()
    {
        var d=new Desk(friends:1);
        await d.Start();
        var outer=d.S.DrawPile;
        var inner=d.Players[1].State.DrawPile;
        var refusal=new InvalidOperationException("合成同步失败");
        var fault=new InvalidOperationException("合成异步失败");
        var marker=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        async Task LateFailure()
        {
            await marker.Task.ConfigureAwait(false);
            Is(DrawDestination.RequestedTop(inner) && !DrawDestination.RequestedTop(outer),"异步异常前仍在内层");
            throw fault;
        }
        await Bridge.InvokeAdd(outer,Top,async ()=>{
            try
            {
                _=Bridge.InvokeAdd<Task>(inner,Top,()=>throw refusal);
                Is(false,"同步异常被吞掉");
            }
            catch (InvalidOperationException e) { Is(ReferenceEquals(e,refusal),"同步异常原样返回"); }
            Is(DrawDestination.RequestedTop(outer) && !DrawDestination.RequestedTop(inner),"同步失败恢复外层");
            Task? original=null;
            var handedBack=Bridge.InvokeAdd(inner,Top,()=>original=LateFailure());
            Is(ReferenceEquals(original,handedBack),"没有包装或替换返回任务");
            Is(DrawDestination.RequestedTop(outer) && !DrawDestination.RequestedTop(inner),"等待中已还原调用者");
            marker.SetResult();
            try { await handedBack; Is(false,"异步异常被吞掉"); }
            catch (InvalidOperationException e) { Is(ReferenceEquals(e,fault),"异步异常原样返回"); }
            Is(DrawDestination.RequestedTop(outer) && !DrawDestination.RequestedTop(inner),"异步失败恢复外层");
            var cancelled=Task.FromCanceled(new CancellationToken(canceled:true));
            Is(ReferenceEquals(Bridge.InvokeAdd(inner,Top,()=>cancelled),cancelled),"已取消任务不被替换");
            Is(DrawDestination.RequestedTop(outer),"取消后恢复外层");
        });
        Is(!DrawDestination.RequestedTop(outer) && !DrawDestination.RequestedTop(inner),"失败调用外无残留");
        var l=d.P.Give<L06>();
        var candidate=d.P.Card<B02>(PileType.Discard);
        d.BeforePileNotice=_=>Task.FromException(fault);
        try { await CardPileCmd.Add(candidate,PileType.Draw,Top); Is(false,"换堆通知前的失败必须传播"); }
        catch (InvalidOperationException e) { Is(ReferenceEquals(e,fault),"换堆失败原样传播"); }
        Eq(l.Flashes,0,"失败且未通知不奖励");
        await d.H.AfterCardChangedPiles(candidate,PileType.Discard,null);
        Eq(l.Flashes,0,"后续孤立通知不沿用失败位置");
        d.BeforePileNotice=null;
        await CardPileCmd.Add(d.P.Card<C01>(PileType.Discard),PileType.Draw,Top);
        Eq(l.Flashes,1,"失败后新置顶仍能生效");
    }
}

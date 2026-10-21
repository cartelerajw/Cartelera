"""Catálogo sintético de preparación, no importador de datos operativos."""
import json
import secrets
from datetime import time, timedelta


def sembrar(private):
    from django.contrib.auth.models import User, Group, Permission
    from django.db import transaction
    from django.utils import timezone
    from congregacion.models import Persona, Grupo, Integrante, Precursor
    from reuniones.models import Reunion, Parte, Asignacion, Apoyo
    from reuniones.publicacion import validar_puestos
    from predicacion.models import Lugar, Territorio, Manzana, TelefonoManzana, Salida, Campania, TrabajoTerritorial, RestriccionVisita
    from organizacion.models import Limpieza, Responsabilidad

    def nuevo(model, **kw):
        obj=model(**kw); obj.full_clean(); obj.save(); return obj

    profiles = {'uat_sin_permisos':None,'uat_lectura':None,
                'uat_reuniones_a':'Reuniones','uat_reuniones_b':'Reuniones',
                'uat_predicacion_a':'Predicación','uat_predicacion_b':'Predicación',
                'uat_catalogos':'Catálogos','uat_organizacion':'Organización',
                'uat_privado':'Consulta privada','uat_conductor_a':None,'uat_conductor_b':None,
                'uat_admin_lectura':None,'uat_coordinacion':None,'uat_coordinacion_b':None}
    credentials={}; ids={}; day=timezone.localdate()
    with transaction.atomic():
        assert not Persona.objects.exists() and not User.objects.exists()
        readers=['persona','grupo','reunion','parte','asignacion','apoyo','salida','lugar','territorio','limpieza','responsabilidad','precursor']
        for name,group in profiles.items():
            password=secrets.token_urlsafe(18); credentials[name]=password
            user=User.objects.create_user(name,password=password)
            if group: user.groups.add(Group.objects.get(name=group))
            if name in ('uat_lectura','uat_admin_lectura'):
                user.user_permissions.set(Permission.objects.filter(codename__in=['view_'+m for m in readers]))
            if name.startswith('uat_coordinacion'): user.is_superuser=True; user.is_staff=True
            if name=='uat_admin_lectura': user.is_staff=True
            user.save()
        personas=[]
        for i in range(1,9):
            personas.append(nuevo(Persona,nombre=f'Persona FICTICIA UAT{i:02}'+(' nombre deliberadamente extenso para comprobar presentación' if i==7 else ''),activo=i!=8,
                telefono='CONTACTO_FICTICIO_UAT',email=f'persona{i:02}@example.invalid',
                usuario=User.objects.get(username='uat_conductor_'+('a' if i==1 else 'b')) if i in (1,2) else None))
        groups=[]
        for i in range(2):
            g=nuevo(Grupo,nombre=f'UAT-G0{i+1}',superintendente=personas[i*2],auxiliar=personas[i*2+1]); groups.append(g)
        for person in personas[:4]: nuevo(Integrante,grupo=groups[0],persona=person)
        places=[nuevo(Lugar,nombre=f'UAT-L0{i}',direccion='DIRECCION_FICTICIA_UAT',enlace='https://example.invalid/ubicacion') for i in (1,2)]
        territories=[]
        for i in (1,2):
            x=i*0.01
            territories.append(nuevo(Territorio,codigo=f'UAT-T0{i}',geometria={'type':'Polygon','coordinates':[[[x,0],[x+.005,0],[x+.005,.005],[x,.005],[x,0]]]},color='#163f5c',enlace_casa='https://example.invalid/privado'))
        blocks=[nuevo(Manzana,territorio=territories[0 if i<3 else 1],etiqueta=f'M0{i}') for i in (1,2,3)]
        for number,active in [('NUMERO_FICTICIO_UAT_01',True),('NUMERO_FICTICIO_UAT_INACTIVO',False)]:
            nuevo(TelefonoManzana,manzana=blocks[0],numero=number,observaciones='Ejemplo ficticio; no llamar',activo=active)
        for kind in ('entre_semana','publica'):
            for state in ('borrador','publicado','cancelado'):
                r=nuevo(Reunion,fecha=day,hora=time(19,30) if kind=='entre_semana' else time(10),tipo=kind,titulo=f'UAT-{kind}-{state}',notas='NOTA_PUBLICA_UAT',acceso_virtual='PRIVADO_REUNION_UAT',estado='borrador')
                sections=['Apertura','Tesoros de la Biblia','Seamos mejores maestros','Nuestra vida cristiana','Cierre'] if kind=='entre_semana' else ['Apertura','Discurso público','Estudio','Cierre']
                for order,section in enumerate(sections,1):
                    part=nuevo(Parte,reunion=r,orden=order,seccion=section,titulo=f'ACTIVIDAD FICTICIA UAT {order}',tipo_actividad='expositiva',duracion_minutos=5)
                    nuevo(Asignacion,parte=part,rol='Responsable ficticio',persona=personas[order%6],requerido=True)
                    if state=='borrador':
                        for role,required in [('Puesto por definir',None),('Puesto necesario pendiente',True),('Puesto opcional',False)]:
                            nuevo(Asignacion,parte=part,rol=role,requerido=required)
                nuevo(Apoyo,reunion=r,funcion='audio',persona=personas[5])
                if state=='publicado': validar_puestos(r.partes.all())
                r.estado=state; r.full_clean(); r.save()
                ids[r.titulo]=r.pk
        for offset,state,mode in [(-1,'publicado','telefonica'),(0,'publicado','telefonica'),(1,'publicado','telefonica'),(0,'borrador','telefonica'),(0,'publicado','presencial')]:
            salida=nuevo(Salida,fecha=day+timedelta(days=offset),hora=time(10),modalidad=mode,lugar=places[0] if mode=='presencial' else None,conductor=personas[0] if state=='publicado' else None,notas='NOTA_PUBLICA_UAT',notas_privadas='PRIVADO_SALIDA_UAT',acceso_virtual='PRIVADO_VIRTUAL_UAT',estado=state)
            salida.territorios.add(territories[0]); ids[f'salida_{mode}_{state}_{offset}']=salida.pk
        campaign=nuevo(Campania,nombre='UAT-CAMPANIA-FICTICIA',inicio=day-timedelta(days=7),fin=day+timedelta(days=7)); campaign.territorios.add(*territories)
        work=nuevo(TrabajoTerritorial,territorio=territories[0],fecha=day-timedelta(days=2),campania=campaign,notas='PRIVADO_TRABAJO_UAT'); work.manzanas.add(blocks[0])
        nuevo(RestriccionVisita,territorio=territories[0],direccion='DIRECCION_FICTICIA_UAT',notas='PRIVADO_RESTRICCION_UAT')
        for i,state in enumerate(('borrador','publicado')):
            nuevo(Limpieza,inicio=day+timedelta(days=i*7),fin=day+timedelta(days=i*7+6),grupo=groups[i],estado=state,notas='NOTA_PUBLICA_UAT')
            nuevo(Precursor,persona=personas[i],fecha_referencia=day,activo=i==0)
            nuevo(Responsabilidad,titulo=f'UAT-RESP-0{i+1}',persona=personas[i],activo=i==0,notas='NOTA_PUBLICA_UAT')
        # Persistir secretos antes de confirmar: si falla el archivo no quedan cuentas sin claves.
        (private/'credenciales.json').write_text(json.dumps(credentials,indent=2),encoding='utf-8')
        (private/'inventario.json').write_text(json.dumps({'fecha_D':str(day),'perfiles':list(profiles),'registros':ids},indent=2),encoding='utf-8')
    print('Fixtures sintéticos preparados: 14 cuentas, 8 personas; inventario privado guardado')
